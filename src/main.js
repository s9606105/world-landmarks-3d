import * as THREE from 'three';
import { Engine } from './engine.js';
import { COUNTRIES, available, loaders } from './data/landmarks.js';
import { person } from './lib/env.js';
import { nightList } from './lib/mat.js';
import GEO from './data/geo.json';
import { EDU } from './data/edu.js';
import { rng } from './lib/noise.js';
import { loadOSM, prepare as prepareOSM, osmLayer } from './lib/osm.js';
import { setTexSize } from './lib/tex.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
let engine;
try { engine = new Engine(view); } catch (e) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 10%;text-align:center">這個瀏覽器無法啟用 WebGL，請改用最新版 Chrome、Safari 或 Edge。</p>'); throw e; }
window.__engine = engine; window.__THREE = THREE; // test hooks (headless checks)
// ?qa: CI checks (scripts/qa.mjs) need a fixed quality tier and frozen sky/water animation so runs are comparable
const QA = /[?&]qa\b/.test(location.search);
if (QA) { engine.fixedTime = 0; engine.setQuality(innerWidth < 760 ? 'high' : 'ultra'); } else engine.setQuality('auto');

const list = available();
const byCountry = {}; for (const l of list) (byCountry[l.c] ||= []).push(l);
const countryOrder = Object.keys(COUNTRIES).filter(c => byCountry[c]);

// ---------- pickers ----------
const selC = $('country'), selL = $('landmark');
selC.innerHTML = `<option value="ALL">🌐 全部國家（${list.length}）</option>` + countryOrder.map(c => `<option value="${c}">${COUNTRIES[c].flag} ${COUNTRIES[c].zh}（${byCountry[c].length}）</option>`).join('');
function landmarksFor(c) { return c === 'ALL' ? countryOrder.flatMap(k => byCountry[k]) : byCountry[c] || []; }
function fillLandmarks(c, selectedId) {
  const ls = landmarksFor(c);
  selL.innerHTML = ls.map(l => `<option value="${l.id}">${c === 'ALL' ? COUNTRIES[l.c].flag + ' ' : ''}${l.zh}</option>`).join('');
  if (selectedId) selL.value = selectedId;
  $('list').innerHTML = ls.map(l => `<button data-id="${l.id}" aria-current="${l.id === selectedId}"><span>${c === 'ALL' ? COUNTRIES[l.c].flag + ' ' : ''}${l.zh}</span><small>${l.h}</small></button>`).join('');
}
// In map mode a pick flies there first; in scene mode it swaps the scene directly.
const pick = (country, id) => (mode === 'map' ? enterFromMap(id) : go(country, id));
selC.addEventListener('change', () => { if (mode === 'map') { fillLandmarks(selC.value, null); mapView?.fitCountry(selC.value); history.replaceState(null, '', '#/'); return; } const ls = landmarksFor(selC.value); go(selC.value, ls[0].id); });
selL.addEventListener('change', () => pick(selC.value, selL.value));
$('list').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) pick(selC.value, b.dataset.id); });
function step(d) { const ls = landmarksFor(selC.value); const i = ls.findIndex(l => l.id === selL.value); const n = ls[(i + d + ls.length) % ls.length]; pick(selC.value, n.id); }
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });

// ---------- info ----------
function showInfo(l) {
  $('name').textContent = `${COUNTRIES[l.c].flag} ${l.zh}`; $('ename').textContent = l.en;
  const ed = EDU[l.id];
  $('city').textContent = l.city; $('year').textContent = l.year; $('height').textContent = l.h; $('desc').textContent = ed ? ed.text : l.desc;
  $('tags').innerHTML = ed ? ed.tags.map(t => `<span>📘 ${t}</span>`).join('') : '';
  $('facts').innerHTML = l.facts.map(f => `<li>${f}</li>`).join('');
  document.title = `${l.zh}｜世界景點 3D`;
}
$('infoToggle').onclick = () => { const i = $('info'); const c = i.classList.toggle('collapsed'); $('infoToggle').setAttribute('aria-expanded', String(!c)); };
if (matchMedia('(max-width: 760px)').matches) $('info').classList.add('collapsed');

// ---------- controls ----------
const fmt = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`; };
$('time').addEventListener('input', (e) => { const h = +e.target.value; $('timeOut').textContent = fmt(h); $('timeIcon').textContent = h < 6.2 || h > 18.6 ? '☾' : '☀'; engine.setTime(h); });
$('rotate').onclick = (e) => { engine.controls.autoRotate = !engine.controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', engine.controls.autoRotate); };
let figure = null;
$('person').onclick = (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on);
  if (on) { figure = person(); placeFigure(); engine.scene.add(figure); toast('人物身高 1.75 m'); } else if (figure) { engine.scene.remove(figure); figure = null; }
};
function placeFigure() { if (!figure || !engine.current) return; const p = engine.current.personAt || [0, 0, 0]; figure.position.set(...p); const s = Math.max(1, (engine.current.viewR || 50) / 120); figure.scale.setScalar(1); figure.userData.hint = s; }
$('reset').onclick = () => engine.resetView();
$('full').onclick = () => { const el = document.documentElement; if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); else document.exitFullscreen?.(); };
$('shot').onclick = () => { const url = engine.screenshot(); const a = document.createElement('a'); a.href = url; a.download = `${selL.value}.png`; a.click(); };
$('quality').addEventListener('change', (e) => { engine.setQuality(e.target.value); toast('畫質已切換，下一個景點會使用新的材質解析度'); });
engine.onQualityAuto = (q) => toast(`畫面較卡，已自動調整畫質為「${{ high: '高', medium: '中', low: '低' }[q]}」`);
let toastT; function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

// ---------- loading ----------
let token = 0;
// secret: quiz mode — load the scene without revealing its name (no info panel, title, hash or loading text)
async function go(country, id, push = true, { secret = false, after = null } = {}) {
  const l = list.find(x => x.id === id) || list[0];
  if (!byCountry[country] && country !== 'ALL') country = l.c;
  if (!secret) { setSpecial(null); selC.value = country; fillLandmarks(country, l.id); showInfo(l); }
  if (push) history.replaceState(null, '', secret ? '#/quiz' : `#/${country.toLowerCase()}/${l.id}`);
  const my = ++token;
  $('loadingText').textContent = secret ? '建模中…' : `建模中：${l.zh}…`; $('loading').classList.add('show'); engine.loading = true;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  try {
    const cfg = GEO[l.id] || {}; const useOSM = cfg.osm !== false && !/[?&]osm=0/.test(location.search);
    const [mod, osm] = await Promise.all([loaders[l.id](), useOSM ? loadOSM(l.id) : null]);
    if (my !== token) return;
    engine.clear();
    prepareOSM(osm, cfg); // city() leaves the OSM zone empty during this build
    let res;
    try { res = await mod.build({ THREE, engine, quality: engine.q }); } finally { prepareOSM(null, cfg); }
    if (my !== token) { disposeGroup(res.group); return; }
    // real surroundings from OpenStreetMap, placed around what the scene already has
    let osmStats = null;
    if (osm) { try { const L = osmLayer({ data: osm, cfg, country: l.c, result: res, renderer: engine.renderer }); if (L) { res.group.add(L.group); osmStats = L.stats; } } catch (e) { console.error('osm layer', e); } }
    window.__osm = osmStats; const usesDem = !!cfg.dem; $('attrOsm').hidden = !osmStats; $('attrDem').hidden = !usesDem; $('osmAttr').hidden = !osmStats && !usesDem;
    engine.mount(res);
    for (const n of nightList(res.group)) engine.registerNight(n.mat, n.base, n.dayGlow);
    engine.setTime(engine.time);
    placeFigure();
    if (after) after();
  } catch (err) { console.error(err); toast('這個景點載入失敗：' + err.message); }
  finally { if (my === token) { $('loading').classList.remove('show'); engine.loading = false; engine.fps.frames = 0; engine.fps.t = -1; } }
}
function disposeGroup(g) { g.traverse(o => { o.geometry?.dispose(); }); }

// ---------- map home ----------
// mode 'map': MapLibre globe with pins (three.js suspended); mode 'scene': the 3D landmark (map hidden, not rendering).
let mode = 'scene', mapView = null, mapReady = null;
function ensureMap() {
  if (!mapReady) mapReady = import('./map.js').then(({ createMap }) => createMap($('map'), { landmarks: list, geo: GEO, countries: COUNTRIES, onPick: (id) => enterFromMap(id), onFail: toast }))
    .then((m) => (mapView = m)).catch((e) => { console.error(e); toast('地圖載入失敗，可用景點清單進入 3D 場景。'); return null; });
  return mapReady;
}
function setMode(m) {
  mode = m; document.body.classList.toggle('mode-map', m === 'map');
  engine.suspended = m === 'map';
  if (m === 'map') requestAnimationFrame(() => mapView?.resize());
}
async function showMap(fromId) {
  setMode('map'); history.replaceState(null, '', '#/');
  document.title = '世界景點 3D｜World Landmarks 3D';
  fillLandmarks(selC.value, null);
  const mv = await ensureMap(); if (!mv || mode !== 'map') return;
  mv.select(fromId || null); mv.resize();
  if (fromId) await mv.flyOut(fromId);
}
let flying = 0;
async function enterFromMap(id) {
  const l = list.find(x => x.id === id); if (!l) return;
  const my = ++flying; loaders[id]().catch(() => {}); // start downloading the scene module while the camera flies
  const mv = await ensureMap();
  if (mv && GEO[id]) { mv.select(id); await mv.flyIn(id); }
  if (my !== flying || mode !== 'map') return;
  setMode('scene'); go(selC.value === 'ALL' ? 'ALL' : l.c, id);
}
$('toMap').onclick = () => showMap(selL.value);

// ---------- 課本裡的世界: quiz and compare modes ----------
// setSpecial(name): body class for 'quiz' / 'compare' (hides the pickers and info that would give the answer away)
function setSpecial(name) {
  document.body.classList.toggle('mode-quiz', name === 'quiz'); if (name !== 'quiz') document.body.classList.remove('quiz-revealed'); document.body.classList.toggle('mode-compare', name === 'compare');
  if (name !== 'quiz') $('quiz').hidden = true; if (name !== 'compare') $('cmp').hidden = true;
  engine.renderer.localClippingEnabled = name === 'compare';
  // GTAO renders depth/normals with its own override material, which ignores clipping planes: the clipped-away
  // surroundings would ghost back in as ambient-occlusion shading, so compare mode turns AO off
  engine.noAO = name === 'compare'; engine.gtao.enabled = engine.q.ao && !engine.noAO;
}
const R = rng((Date.now() % 1e9) | 0);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const quiz = { right: 0, total: 0, cur: null, recent: [] };
try { Object.assign(quiz, JSON.parse(sessionStorage.getItem('quiz') || '{}'), { cur: null }); } catch { /* private mode */ }
const saveQuiz = () => { try { sessionStorage.setItem('quiz', JSON.stringify({ right: quiz.right, total: quiz.total, recent: quiz.recent })); } catch { /* ignore */ } };
const label = (l) => `${COUNTRIES[l.c].flag} ${l.zh}｜${COUNTRIES[l.c].zh}`;
function startQuiz() {
  setMode('scene'); setSpecial('quiz');
  const pool = list.filter(l => !quiz.recent.includes(l.id)); const l = pool[Math.floor(R() * pool.length)] || list[0];
  quiz.cur = l; quiz.recent = [...quiz.recent, l.id].slice(-20);
  const opts = shuffle([l, ...shuffle(list.filter(x => x.id !== l.id)).slice(0, 3)]);
  const q = $('quiz'); q.hidden = false; q.classList.remove('done'); document.body.classList.remove('quiz-revealed');
  $('quizScore').textContent = `答對 ${quiz.right} / ${quiz.total}`;
  $('quizQ').textContent = '這是哪裡？拖曳畫面可以轉動視角。';
  $('quizOpts').innerHTML = opts.map(o => `<button data-id="${o.id}">${label(o)}</button>`).join('');
  $('quizNext').hidden = true;
  go(l.c, l.id, true, { secret: true, after: () => engine.peek(0.3 + R() * 0.12, (R() - 0.5) * 2.2, R(), R()) });
}
$('quizOpts').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]'); const l = quiz.cur; if (!b || !l || $('quiz').classList.contains('done')) return;
  const ok = b.dataset.id === l.id; quiz.total++; if (ok) quiz.right++; saveQuiz();
  $('quiz').classList.add('done');
  for (const x of $('quizOpts').children) x.classList.toggle(x.dataset.id === l.id ? 'right' : 'wrong', x.dataset.id === l.id || x === b);
  $('quizQ').textContent = `${ok ? '答對了！' : '差一點！'}這是${COUNTRIES[l.c].zh}的${l.zh}。${EDU[l.id] ? EDU[l.id].tags[0] : ''}`;
  $('quizScore').textContent = `答對 ${quiz.right} / ${quiz.total}`;
  engine.resetView(); showInfo(l); document.body.classList.add('quiz-revealed');
  // after a moment, fly back out to the globe so the answer lands on the map
  setTimeout(async () => { if (quiz.cur !== l || !document.body.classList.contains('mode-quiz')) return; await showMap(l.id, true); $('quizNext').hidden = false; }, 2600);
});
$('quizNext').onclick = () => startQuiz();
$('quizExit').onclick = () => { const l = quiz.cur; quiz.cur = null; setSpecial(null); if (mode !== 'map' && l) go(l.c, l.id); };
$('toQuiz').onclick = () => startQuiz();

// compare: 2–3 landmarks side by side on one plaza at true relative scale. Each scene is built without its OSM layer
// at reduced texture size and clipped to its own focus box, so the phone memory budget still holds.
const DEF_CMP = ['taipei-101', 'burj-khalifa', 'eiffel-tower'];
function fillCmp(ids) {
  const opt = (sel) => `<option value="">（不選）</option>` + countryOrder.flatMap(c => byCountry[c]).map(l => `<option value="${l.id}"${l.id === sel ? ' selected' : ''}>${COUNTRIES[l.c].flag} ${l.zh}</option>`).join('');
  $('cmpPick').innerHTML = [0, 1, 2].map(i => `<select aria-label="比較景點 ${i + 1}">${opt(ids[i])}</select>`).join('');
}
$('cmp').querySelector('.quiz-head b').onclick = () => $('cmp').classList.toggle('min');
$('toCmp').onclick = () => compare([selL.value, ...DEF_CMP.filter(id => id !== selL.value)].slice(0, 3));
$('cmpGo').onclick = () => { const ids = [...$('cmpPick').querySelectorAll('select')].map(s => s.value).filter(Boolean); const u = [...new Set(ids)]; if (u.length < 2) return toast('至少選兩個景點'); compare(u); };
$('cmpExit').onclick = () => { setSpecial(null); const id = $('cmpPick').querySelector('select')?.value || list[0].id; const l = list.find(x => x.id === id) || list[0]; go(l.c, l.id); };
async function compare(ids) {
  if (ids.length < 2) ids = DEF_CMP;
  setMode('scene'); setSpecial('compare'); $('cmp').hidden = false; fillCmp(ids);
  history.replaceState(null, '', `#/compare/${ids.join(',')}`); document.title = '比大小｜世界景點 3D';
  const ls = ids.map(id => list.find(x => x.id === id)); const my = ++token;
  $('loadingText').textContent = `建模中：${ls.map(l => l.zh).join('、')}…`; $('loading').classList.add('show'); engine.loading = true;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const tex0 = engine.q.tex;
  try {
    const mods = await Promise.all(ls.map(l => loaders[l.id]()));
    if (my !== token) return;
    engine.clear(); setTexSize(Math.min(256, tex0)); prepareOSM(null, {});
    const group = new THREE.Group(); const parts = []; let x = 0, maxH = 0, maxD = 0;
    for (const [k, mod] of mods.entries()) {
      const res = await mod.build({ THREE, engine, quality: engine.q }); if (my !== token) { disposeGroup(res.group); return; }
      const f = (res.focus || new THREE.Box3().setFromObject(res.group)).clone(); const fs = f.getSize(new THREE.Vector3());
      const pad = Math.max(4, Math.max(fs.x, fs.z) * 0.08), w = fs.x + 2 * pad;
      res.group.position.x = x - f.min.x + pad; group.add(res.group);
      // clip box in the row's authoring frame (x from the row cursor, z from the scene's own focus box)
      parts.push({ l: ls[k], res, box: new THREE.Box3(new THREE.Vector3(x, -1e4, f.min.z - pad), new THREE.Vector3(x + w, 1e5, f.max.z + pad)), top: f.max.y });
      maxH = Math.max(maxH, f.max.y); maxD = Math.max(maxD, fs.z + 2 * pad); x += w + Math.max(10, maxH * 0.08);
    }
    const W = x; group.position.x = -W / 2; // boxes stay in the group's local frame; matrixWorld carries the shift
    // labels alternate in height so neighbours of similar size don't cover each other
    parts.forEach((p, k) => group.add(tag(p.l, (p.box.min.x + p.box.max.x) / 2, p.top + (k % 2 ? Math.max(maxH, 30) * 0.16 : 0), (p.box.min.z + p.box.max.z) / 2, maxH)));
    const H = Math.max(maxH, 20);
    const result = { group, ground: { kind: 'paving', tint: 0xb8b4aa }, focus: new THREE.Box3(new THREE.Vector3(-W / 2, 0, -maxD / 2), new THREE.Vector3(W / 2, H, maxD / 2)),
      camera: { dist: Math.max(W * 1.0, H * 2.15), el: 6, az: 180, target: [0, H * 0.52, 0], max: Math.max(W, H) * 8, portrait: { dist: Math.max(W * 2.1, H * 2.6), el: 6, az: 180, target: [0, H * 0.62, 0] } }, shadowRadius: Math.max(W, H) * 0.7, fogDensity: 1 / (Math.max(W, H) * 30) };
    engine.mount(result); for (const n of nightList(group)) engine.registerNight(n.mat, n.base, n.dayGlow); engine.setTime(engine.time);
    // world-space clipping planes, computed after mount (which mirrors the group for north-up)
    for (const p of parts) {
      const wb = new THREE.Box3(); group.updateMatrixWorld(true);
      for (let c = 0; c < 8; c++) wb.expandByPoint(new THREE.Vector3(c & 1 ? p.box.max.x : p.box.min.x, 0, c & 4 ? p.box.max.z : p.box.min.z).applyMatrix4(group.matrixWorld));
      const planes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -wb.min.x), new THREE.Plane(new THREE.Vector3(-1, 0, 0), wb.max.x), new THREE.Plane(new THREE.Vector3(0, 0, 1), -wb.min.z), new THREE.Plane(new THREE.Vector3(0, 0, -1), wb.max.z)];
      p.res.group.traverse((o) => { for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) { m.clippingPlanes = planes; m.clipShadows = true; m.needsUpdate = true; } });
    }
    if (matchMedia('(max-width: 760px)').matches) $('cmp').classList.add('min'); // phones: keep the view clear, tap the title to change picks
    $('cmpInfo').innerHTML = parts.map(p => `<li>${COUNTRIES[p.l.c].flag} ${p.l.zh}：<b>${p.l.h}</b></li>`).join('');
  } catch (err) { console.error(err); toast('比較載入失敗：' + err.message); }
  finally { setTexSize(tex0); if (my === token) { $('loading').classList.remove('show'); engine.loading = false; engine.fps.frames = 0; engine.fps.t = -1; } }
}
// floating label (canvas sprite) above a landmark in compare mode
function tag(l, x, top, z, maxH) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(13,20,32,0.78)'; g.beginPath(); g.roundRect(4, 4, 504, 120, 24); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 50px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(l.zh.slice(0, 9), 256, 62);
  g.fillStyle = '#f0c46a'; g.font = '38px system-ui, sans-serif'; g.fillText(l.h, 256, 108);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // constant on-screen size (sizeAttenuation off): a 33 m and an 828 m landmark get equally readable labels
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false })); s.center.set(0.5, 0);
  s.scale.set(0.16, 0.04, 1); s.position.set(x, top + Math.max(maxH, 30) * 0.03, z); s.renderOrder = 10; return s;
}

function fromHash() {
  if (/^#\/quiz/.test(location.hash)) return startQuiz();
  const cm = location.hash.match(/^#\/compare\/([a-z0-9,-]+)/); if (cm) return compare(cm[1].split(',').filter(id => list.some(l => l.id === id)).slice(0, 3));
  const m = location.hash.match(/^#\/([a-z]+)\/([a-z0-9-]+)/);
  if (m && list.some(l => l.id === m[2])) { setMode('scene'); return go(m[1].toUpperCase(), m[2], false); }
  showMap(null);
}
addEventListener('hashchange', fromHash);
fromHash();
