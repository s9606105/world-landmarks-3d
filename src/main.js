import * as THREE from 'three';
import { Engine } from './engine.js';
import { COUNTRIES, available, loaders } from './data/landmarks.js';
import { person } from './lib/env.js';
import { nightList } from './lib/mat.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
let engine;
try { engine = new Engine(view); } catch (e) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 10%;text-align:center">這個瀏覽器無法啟用 WebGL，請改用最新版 Chrome、Safari 或 Edge。</p>'); throw e; }
window.__engine = engine;
engine.setQuality('auto');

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
selC.addEventListener('change', () => { const ls = landmarksFor(selC.value); go(selC.value, ls[0].id); });
selL.addEventListener('change', () => go(selC.value, selL.value));
$('list').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); if (b) go(selC.value, b.dataset.id); });
function step(d) { const ls = landmarksFor(selC.value); const i = ls.findIndex(l => l.id === selL.value); const n = ls[(i + d + ls.length) % ls.length]; go(selC.value, n.id); }
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });

// ---------- info ----------
function showInfo(l) {
  $('name').textContent = `${COUNTRIES[l.c].flag} ${l.zh}`; $('ename').textContent = l.en;
  $('city').textContent = l.city; $('year').textContent = l.year; $('height').textContent = l.h; $('desc').textContent = l.desc;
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
async function go(country, id, push = true) {
  const l = list.find(x => x.id === id) || list[0];
  if (!byCountry[country] && country !== 'ALL') country = l.c;
  selC.value = country; fillLandmarks(country, l.id); showInfo(l);
  if (push) history.replaceState(null, '', `#/${country.toLowerCase()}/${l.id}`);
  const my = ++token;
  $('loadingText').textContent = `建模中：${l.zh}…`; $('loading').classList.add('show'); engine.loading = true;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  try {
    const mod = await loaders[l.id]();
    if (my !== token) return;
    engine.clear();
    const res = await mod.build({ THREE, engine, quality: engine.q });
    if (my !== token) { disposeGroup(res.group); return; }
    engine.mount(res);
    for (const n of nightList(res.group)) engine.registerNight(n.mat, n.base, n.dayGlow);
    engine.setTime(engine.time);
    placeFigure();
  } catch (err) { console.error(err); toast('這個景點載入失敗：' + err.message); }
  finally { if (my === token) { $('loading').classList.remove('show'); engine.loading = false; engine.fps.frames = 0; engine.fps.t = -1; } }
}
function disposeGroup(g) { g.traverse(o => { o.geometry?.dispose(); }); }

function fromHash() {
  const m = location.hash.match(/^#\/([a-z]+)\/([a-z0-9-]+)/);
  if (m && list.some(l => l.id === m[2])) return go(m[1].toUpperCase(), m[2], false);
  go('TW', list.find(l => l.c === 'TW')?.id || list[0].id);
}
addEventListener('hashchange', fromHash);
fromHash();
