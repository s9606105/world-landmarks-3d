// MODULE: map
// Purpose: the home view, a MapLibre GL globe on OpenFreeMap vector tiles with one pin per landmark at its real position.
// Use case: browse the world, then fly into a landmark before the three.js scene takes over (main.js drives the switch).
// MapLibre is loaded lazily, so a deep link straight into a scene never downloads it.
//
// Map data © OpenStreetMap contributors (ODbL); tiles by OpenFreeMap / OpenMapTiles, credited in the map's attribution control.

const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Create the map view.
 * @param {HTMLElement} container element the map fills
 * @param {{landmarks: Array<{id:string,c:string,zh:string,en:string,h:string}>, geo: Record<string,{lat:number,lng:number}>, countries: object, onPick: (id:string)=>void, onFail?: (msg:string)=>void}} opts
 * @return {Promise<{flyIn:(id:string)=>Promise<void>, flyOut:(id:string)=>Promise<void>, fitCountry:(c:string)=>void, select:(id:string|null)=>void, resize:()=>void, map:object}>}
 * Time: O(n) pins / Space: O(n)
 */
export async function createMap(container, { landmarks, geo, countries, onPick, onFail }) {
  const [{ default: maplibregl }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]);
  const pts = landmarks.filter((l) => geo[l.id]);
  const map = new maplibregl.Map({
    container, style: STYLE, center: [121.5, 25], zoom: 1.6, minZoom: 0.8, maxPitch: 70,
    attributionControl: { compact: true }, dragRotate: true, cooperativeGestures: false,
    localIdeographFontFamily: '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif',
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  let loaded = false;
  map.on('style.load', () => { loaded = true; try { map.setProjection({ type: 'globe' }); } catch { /* older GL: stays Mercator */ } });
  // Edge case: tiles blocked or offline. The pins and the list still work, so say so once instead of failing silently.
  let warned = false;
  map.on('error', (e) => { if (!loaded && !warned) { warned = true; onFail?.('地圖底圖暫時無法載入，仍可用景點清單或圖釘進入 3D 場景。'); } console.warn('map', e?.error?.message || e); });
  setTimeout(() => { if (!loaded && !warned) { warned = true; onFail?.('地圖底圖載入較慢，仍可用景點清單進入 3D 場景。'); } }, 12000);

  const markers = new Map();
  for (const l of pts) {
    const el = document.createElement('button');
    el.className = 'pin'; el.type = 'button'; el.dataset.id = l.id; el.setAttribute('aria-label', `${l.zh}（${l.en}）`);
    el.innerHTML = `<i></i><span>${countries[l.c]?.flag || ''} ${l.zh}</span>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      // Edge case: pins that overlap at this zoom (Tokyo Tower / Skytree at country scale). A tap there would enter whichever
      // pin is on top, so zoom in to separate them instead and let the second tap choose.
      const at = (o) => map.project([geo[o.id].lng, geo[o.id].lat]); const p0 = at(l);
      const near = pts.filter((o) => o !== l && Math.hypot(at(o).x - p0.x, at(o).y - p0.y) < 30);
      if (near.length && map.getZoom() < 14) {
        const b = new maplibregl.LngLatBounds(); for (const o of [l, ...near]) b.extend([geo[o.id].lng, geo[o.id].lat]);
        map.fitBounds(b, { padding: 140, maxZoom: 14, duration: reduceMotion() ? 0 : 1200, essential: true }); return;
      }
      onPick(l.id);
    });
    const m = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([geo[l.id].lng, geo[l.id].lat]).addTo(map);
    markers.set(l.id, m);
  }
  // labels only once zoomed in enough that they don't pile up on the globe
  const labelMode = () => container.classList.toggle('labels', map.getZoom() >= 3.6);
  map.on('zoom', labelMode); labelMode();

  const fly = (opts, ms) => new Promise((res) => {
    if (reduceMotion()) { map.jumpTo(opts); return res(); }
    let done = false; const end = () => { if (!done) { done = true; res(); } };
    map.once('moveend', end); setTimeout(end, ms + 1500); // moveend can be swallowed if the user grabs the map mid-flight
    map.flyTo({ ...opts, duration: ms, essential: true });
  });

  return {
    map,
    /** Fly from wherever the camera is down to street level over the landmark. */
    flyIn: (id) => { const g = geo[id]; return fly({ center: [g.lng, g.lat], zoom: 16.2, pitch: 58, bearing: -18 }, 2800); },
    /** Start at street level over the landmark and pull back out to the region. */
    flyOut: (id) => { const g = geo[id]; if (!g) return Promise.resolve(); map.jumpTo({ center: [g.lng, g.lat], zoom: 15.5, pitch: 55, bearing: -18 }); return fly({ center: [g.lng, g.lat], zoom: 4.2, pitch: 0, bearing: 0 }, 2200); },
    fitCountry: (c) => {
      const ls = c === 'ALL' ? pts : pts.filter((l) => l.c === c); if (!ls.length) return;
      if (c === 'ALL') { fly({ center: [60, 25], zoom: 1.4, pitch: 0, bearing: 0 }, 1800); return; }
      const b = new maplibregl.LngLatBounds(); for (const l of ls) b.extend([geo[l.id].lng, geo[l.id].lat]);
      map.fitBounds(b, { padding: { top: 120, bottom: 80, left: 60, right: 60 }, maxZoom: ls.length === 1 ? 9 : 7, duration: reduceMotion() ? 0 : 1800, essential: true });
    },
    select: (id) => { for (const [k, m] of markers) m.getElement().classList.toggle('on', k === id); },
    resize: () => map.resize(),
  };
}
