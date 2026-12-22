// Rendering engine: renderer, sky, sun, environment lighting, post-processing, quality management.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { natural, waterNormals, setMaxAnisotropy, setTexSize, clearTexCache } from './lib/tex.js';
import { rng } from './lib/noise.js';

export const QUALITY = {
  ultra: { dpr: 2, ao: true, bloom: true, shadow: 4096, smaa: true, water: 1024, tex: 1024 },
  // high is the phone default (auto on touch devices): iOS kills a WebKit tab around 1–1.5 GB, so textures stay at 512
  // and the shadow map at 2048 (a 4096² depth map alone is 64 MB).
  high: { dpr: 1.5, ao: true, bloom: true, shadow: 2048, smaa: true, water: 512, tex: 512 },
  medium: { dpr: 1.25, ao: false, bloom: true, shadow: 2048, smaa: true, water: 512, tex: 512 },
  low: { dpr: 1, ao: false, bloom: false, shadow: 1024, smaa: false, water: 256, tex: 512 },
};

export class Engine {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(r.domElement);
    setMaxAnisotropy(r.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 20000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotateSpeed = 0.35;

    // sky
    this.sky = new Sky(); this.sky.material.uniforms.cloudCoverage.value = 0.35; this.sky.material.uniforms.cloudDensity.value = 0.5;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.skyScene = new THREE.Scene(); this.skyForEnv = new Sky(); this.skyForEnv.scale.setScalar(1000); this.skyForEnv.material.uniforms.cloudCoverage.value = 0; this.skyScene.add(this.skyForEnv);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.stars = makeStars(); this.scene.add(this.stars);

    // lights
    this.sun = new THREE.DirectionalLight(0xffffff, 3.2); this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0002; this.sun.shadow.radius = 2.5; this.sun.shadow.normalBias = 0.6;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x8a7a5a, 0.35); this.scene.add(this.hemi);

    this.scene.fog = new THREE.FogExp2(0xc8d6e5, 0.0002);

    this.time = 15.5; this.nightMats = []; this.frameHooks = []; this.current = null;
    this.qualityName = 'auto'; this.q = QUALITY.ultra;
    this.clock = new THREE.Timer(); this.clock.connect?.(document);
    this.fps = { frames: 0, t: 0, value: 60, samples: [] };

    this._setupComposer();
    this.resize();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; });
    this.renderer.setAnimationLoop(() => this.frame());
  }

  _setupComposer() {
    const r = this.renderer; const w = this.container.clientWidth || 800, h = this.container.clientHeight || 600;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.gtao = new GTAOPass(this.scene, this.camera, w, h);
    this.gtao.output = GTAOPass.OUTPUT.Default; this.gtao.blendIntensity = 1.0;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.6, 0.92);
    this.output = new OutputPass();
    this.smaa = new SMAAPass();
    for (const p of [this.renderPass, this.gtao, this.bloom, this.output, this.smaa]) this.composer.addPass(p);
  }

  setQuality(name) {
    this.qualityName = name;
    const isMobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
    const q = this.q = QUALITY[name === 'auto' ? (isMobile ? 'high' : 'ultra') : name];
    setTexSize(q.tex);
    this.gtao.enabled = q.ao && !this.noAO; this.bloom.enabled = q.bloom && (this.night || 0) > 0.25; this.smaa.enabled = q.smaa;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.resize();
  }
  // auto-degrade when frame rate is poor (only in auto mode)
  _autoQuality(dt) {
    if (this.qualityName !== 'auto' || this.loading) return;
    const f = this.fps; f.frames++; f.t += dt;
    if (f.t > 2) { f.value = f.frames / f.t; f.frames = 0; f.t = 0;
      const order = ['ultra', 'high', 'medium', 'low']; const i = order.indexOf(Object.keys(QUALITY).find(k => QUALITY[k] === this.q));
      if (f.value < 24 && i < 3) { const nq = QUALITY[order[i + 1]]; this.q = nq; this.gtao.enabled = nq.ao && !this.noAO; this.bloom.enabled = nq.bloom && (this.night || 0) > 0.25; this.smaa.enabled = nq.smaa; this.resize(); this.onQualityAuto?.(order[i + 1]); }
    }
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, this.q.dpr);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px'; this.renderer.domElement.style.height = h + 'px';
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ---------- time of day ----------
  setTime(hour) {
    this.time = hour;
    // simple solar model, sun rises in the east (+x) and sets in the west, south at noon (-z)
    const dayT = (hour - 6) / 12; // 0 at sunrise, 1 at sunset
    const elev = Math.sin(dayT * Math.PI) * THREE.MathUtils.degToRad(62) - (dayT < 0 || dayT > 1 ? THREE.MathUtils.degToRad(25) * Math.min(1, Math.abs(dayT < 0 ? dayT : dayT - 1) * 4) : 0);
    const az = THREE.MathUtils.degToRad(90 + dayT * 180 + (this.current?.sunAzOffset || 0));
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)).normalize();
    dir.z = -dir.z; // the solar model above uses north = +z (authoring frame); the world has north = -z
    this.sunDir = dir;
    const elevDeg = THREE.MathUtils.radToDeg(elev);
    const night = THREE.MathUtils.clamp((2 - elevDeg) / 10, 0, 1); // 0 day, 1 night
    const dusk = THREE.MathUtils.clamp(1 - Math.abs(elevDeg - 3) / 14, 0, 1);
    this.night = night;
    for (const s of [this.sky, this.skyForEnv]) {
      const u = s.material.uniforms; u.sunPosition.value.copy(dir);
      u.turbidity.value = 6 + dusk * 4; u.rayleigh.value = 1.2 + dusk * 1.5; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
    }
    // sun light colour/intensity
    const warm = new THREE.Color().setHSL(0.08, 0.9, 0.62), white = new THREE.Color(0xfff4e6);
    this.sun.color.copy(white).lerp(warm, dusk);
    this.sun.intensity = 3.4 * (1 - night) * THREE.MathUtils.clamp(elevDeg / 6 + 0.25, 0, 1);
    if (night > 0.95) { // moonlight
      // Why 1.1: at 0.5 unlit landmarks (Kinkaku-ji, Machu Picchu, Stonehenge) sank into black; a full-moon key keeps
      // their form readable while lit windows and floodlights still dominate
      this.sun.color.set(0x9fb4ff); this.sun.intensity = 1.1; dir.set(-0.3, 0.9, -0.3).normalize(); /* high moon: a low one left valleys (Machu Picchu) in mountain shadow */ this.sunDir = dir;
    }
    const nb = this.current?.nightBoost ?? 1; // per scene: dark, unlit sites (forested Andes) need more moon fill to read
    this.hemi.intensity = 0.25 + (1 - night) * 0.25 + night * 0.2 * nb; if (night > 0.95) this.sun.intensity *= Math.sqrt(nb); this.hemi.color.set(night > 0.5 ? 0x3a4f7c : 0xbfd8ff);
    const fogDay = new THREE.Color(0xc5d5e4), fogDusk = new THREE.Color(0xd8b394), fogNight = new THREE.Color(0x0b1220);
    this.scene.fog.color.copy(fogDay).lerp(fogDusk, dusk * (1 - night)).lerp(fogNight, night);
    // night fog is near-black: at day density it swallowed whole valleys (Machu Picchu), so thin it with the light
    if (this.fogBase) this.scene.fog.density = this.fogBase * (1 - 0.5 * night);
    this.stars.material.opacity = night;
    this.renderer.toneMappingExposure = 0.72 + night * 0.35;
    // day: bloom off (the HDR sun disk smears a white veil over wide views); night: glow on lit windows
    this.bloom.enabled = !!this.q?.bloom && night > 0.25;
    this.bloom.threshold = night > 0.5 ? 0.85 : 6.0; this.bloom.strength = night > 0.5 ? 0.7 : 0.18; this.bloom.radius = 0.55;
    for (const m of this.nightMats) m.mat.emissiveIntensity = m.base * Math.max(night, m.dayGlow || 0);
    if (this.water) { this.water.material.uniforms.sunDirection.value.copy(dir); this.water.material.uniforms.sunColor.value.copy(this.sun.color).multiplyScalar(Math.max(0.05, 1 - night)); }
    this._updateEnv();
    this._placeSun();
  }
  _updateEnv() {
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(this.skyScene, 0, 0.1, 2000);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.5 * (1 - this.night) + 0.06;
  }
  _placeSun() {
    const R = this.current?.radius || 100; const c = this.current?.center || new THREE.Vector3();
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.sunDir, R * 4);
    const cam = this.sun.shadow.camera; const s = R * 1.15;
    cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = R * 0.5; cam.far = R * 8; cam.updateProjectionMatrix();
    this.sun.shadow.normalBias = Math.max(0.02, R / 2000);
  }

  registerNight(mat, base = 1, dayGlow = 0) { this.nightMats.push({ mat, base, dayGlow }); mat.emissiveIntensity = base * Math.max(this.night || 0, dayGlow); }

  // ---------- landmark lifecycle ----------
  clear() {
    if (!this.current) return;
    const g = this.current.group; this.scene.remove(g);
    // Why: materials don't own their textures in three.js; without disposing them every visited scene's textures stayed
    // on the GPU (and in the texture cache), which grew until iOS killed the tab.
    const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap'];
    g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for (const k of ['envMap']) if (m[k]) m[k] = null; for (const k of TEX) if (m[k]?.isTexture) m[k].dispose(); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) u.value.dispose(); m.dispose(); }); } });
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); this.ground.material.dispose(); this.ground = null; }
    if (this.water) { this.scene.remove(this.water); this.water.geometry.dispose(); this.water.material.dispose(); this.water.getRenderTarget?.()?.dispose(); this.water = null; }
    clearTexCache(); // the cache only saves repainting within one scene; across scenes it was a leak
    this.nightMats = []; this.frameHooks = []; this.current = null;
  }

  mount(result) {
    // Landmarks are authored with east = +x and north = +z, which is a left-handed (mirrored) map in three.js's
    // right-handed frame. Mirror z once here so every scene matches reality: north = -z, east = +x.
    result = mirrorNorth(result);
    const { group } = result;
    this.scene.add(group);
    const box = new THREE.Box3().setFromObject(group, true);
    const size = box.getSize(new THREE.Vector3()); const center = box.getCenter(new THREE.Vector3());
    const focus = result.focus || box; // optional sub-box to frame
    const fsize = focus.getSize(new THREE.Vector3()), fcenter = focus.getCenter(new THREE.Vector3());
    const R = Math.max(fsize.x, fsize.y, fsize.z) * 0.6;
    this.current = { ...result, radius: result.shadowRadius || Math.max(size.x, size.z, size.y) * 0.6, center: result.shadowCenter || new THREE.Vector3(center.x, 0, center.z), viewR: R };
    // ground
    const gr = 'ground' in result ? result.ground : { kind: 'grass' };
    if (gr && gr.kind) {
      const S = gr.size || Math.max(R * 40, 3000);
      const t = natural(gr.kind, gr.opts);
      const mat = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, color: gr.tint || 0xffffff });
      const geo = new THREE.PlaneGeometry(S, S, 1, 1); geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * S, uv.getY(i) * S);
      this.ground = new THREE.Mesh(geo, mat); this.ground.position.y = gr.y ?? -0.02; this.ground.receiveShadow = true; this.scene.add(this.ground);
    }
    if (result.water) this.addWater(result.water);
    // fog density so far distance fades: visible ~ 30 R
    this.fogBase = result.fogDensity ?? (1.6 / (R * 45)); this.scene.fog.density = this.fogBase * (1 - 0.5 * (this.night || 0));
    // camera
    const portrait = this.camera.aspect < 1.2;
    const cv0 = result.camera || {}; const cv = portrait && cv0.portrait ? { ...cv0, ...cv0.portrait } : cv0;
    this.camera.fov = cv.fov || (innerWidth < innerHeight ? 55 : 42); this.camera.updateProjectionMatrix();
    const dist = cv.dist || R * 2.6; const el = THREE.MathUtils.degToRad(cv.el ?? 18); const az = THREE.MathUtils.degToRad(cv.az ?? 35);
    const target = cv.target ? new THREE.Vector3(...cv.target) : new THREE.Vector3(fcenter.x, fsize.y * 0.38, fcenter.z);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // Portrait screens: the authored view was composed for a ~16:10 desktop window. Pull the camera back
    // (along the same direction) until the phone sees as much of the focus box horizontally as desktop did.
    const fitMul = cv0.portrait ? 1 : this._portraitFit(result.focus, target, dir, dist, cv.fov || 42);
    this.home = { target: target.clone(), pos: target.clone().add(dir.multiplyScalar(dist * fitMul)) };
    this.controls.minDistance = cv.min || Math.max(2, R * 0.08); this.controls.maxDistance = Math.max(cv.max || R * 12, dist * fitMul * 1.2);
    this.resetView();
    // AO radius scaled to the landmark
    this.gtao.updateGtaoMaterial({ radius: Math.min(30, Math.max(0.5, R * 0.03)), distanceExponent: 1.5, thickness: Math.max(1, R * 0.02), scale: 1.0, samples: 16 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    if (result.onFrame) this.frameHooks.push(result.onFrame);
    this.setTime(this.time);
  }
  _portraitFit(focus, target, dir, dist, refFov) {
    const a = this.camera.aspect; if (!focus || a >= 1.2) return 1;
    const tanV = (f) => Math.tan(THREE.MathUtils.degToRad(f) / 2);
    const cam = new THREE.PerspectiveCamera();
    const corners = []; for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? focus.max.x : focus.min.x, i & 2 ? focus.max.y : focus.min.y, i & 4 ? focus.max.z : focus.min.z));
    const need = (m) => { // widest horizontal tan of the focus box seen from distance dist*m
      cam.position.copy(target).addScaledVector(dir, dist * m); cam.lookAt(target); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      let t = 0; const v = new THREE.Vector3();
      for (const c of corners) { v.copy(c).applyMatrix4(cam.matrixWorldInverse); if (v.z < -1e-3) t = Math.max(t, Math.abs(v.x) / -v.z); }
      return t;
    };
    const desk = tanV(refFov) * 1.6, phone = tanV(this.camera.fov) * a * 0.96;
    const want = Math.min(need(1), desk) * 0.8; if (want <= phone) return 1;
    let m = 1; while (m < 1.6 && 0.8 * Math.min(need(m), desk * need(m) / need(1)) > phone) m += 0.05;
    return m;
  }
  /**
   * Close-up of one part of the landmark (quiz mode): rotate the home view by `turn` radians, move in to `k` of the home
   * distance and aim at a point inside the focus box picked by u, w in [0, 1].
   * @param {number} k @param {number} turn @param {number} u @param {number} w @return {void}
   */
  peek(k, turn, u, w) {
    if (!this.home || !this.current) return; const f = this.current.focus;
    const t = this.home.target.clone(); const v = this.home.pos.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiplyScalar(k);
    if (f) { t.x = f.min.x + (f.max.x - f.min.x) * (0.3 + 0.4 * u); t.y = f.min.y + (f.max.y - f.min.y) * (0.25 + 0.5 * w); t.z = (f.min.z + f.max.z) / 2; }
    const pos = t.clone().add(v); pos.y = Math.max(pos.y, t.y * 0.4 + 1.5);
    this.camera.position.copy(pos); this.controls.target.copy(t); this.controls.update();
  }
  resetView() { if (!this.home) return; this.camera.position.copy(this.home.pos); this.controls.target.copy(this.home.target); this.controls.update(); }

  addWater({ size = 20000, sizeZ = null, y = 0, x = 0, z = 0, color = 0x1d3a4a, distortion = 2.5, wave = 1.2 }) {
    const geo = new THREE.PlaneGeometry(size, sizeZ ?? size);
    const w = new Water(geo, { textureWidth: this.q.water, textureHeight: this.q.water, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: color, distortionScale: distortion, fog: true });
    w.rotation.x = -Math.PI / 2; w.position.set(x, y, z); w.material.uniforms.size.value = wave; w.receiveShadow = true;
    this.water = w; this.scene.add(w);
  }

  frame() {
    if (this.paused || this.suspended) return; // suspended: the map view is showing, so the 3D scene costs nothing
    this.clock.update(); const dt = Math.min(0.1, this.clock.getDelta()); const t = this.fixedTime ?? this.clock.getElapsed(); // fixedTime: QA screenshots stay comparable
    this.controls.update();
    // dynamic clip planes for scenes from 10 m to 40 km
    const d = this.camera.position.distanceTo(this.controls.target);
    const R = this.current?.viewR || 100;
    this.camera.near = Math.max(0.1, Math.min(d * 0.01, R * 0.02)); this.camera.far = Math.max(d * 60, R * 80, 4000, this.current?.farMin || 0); this.camera.updateProjectionMatrix();
    this.sky.scale.setScalar(this.camera.far * 0.5); this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position); this.stars.scale.setScalar(this.camera.far * 0.45);
    this.sky.material.uniforms.time.value = t;
    if (this.water) this.water.material.uniforms.time.value = t * 0.4;
    for (const h of this.frameHooks) h(t, dt, this);
    this.composer.render(dt);
    this._autoQuality(dt);
  }
  screenshot() { this.composer.render(0); return this.renderer.domElement.toDataURL('image/png'); }
}

function makeStars() {
  const N = 2500, pos = new Float32Array(N * 3);
  const R = rng(4242); // deterministic sky: same stars every load
  for (let i = 0; i < N; i++) { const u = R(), v = R() * 0.95; const th = u * Math.PI * 2, ph = Math.acos(1 - v); pos.set([Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -1; return p;
}

// Converts a landmark's build() result from the authoring frame (north = +z) to the world frame (north = -z).
function mirrorNorth(r) {
  r.group.scale.z = -r.group.scale.z; r.group.updateMatrixWorld(true);
  const fz = (v) => (v ? [v[0], v[1], -v[2]] : v);
  const out = { ...r };
  if (r.focus) out.focus = new THREE.Box3(new THREE.Vector3(r.focus.min.x, r.focus.min.y, -r.focus.max.z), new THREE.Vector3(r.focus.max.x, r.focus.max.y, -r.focus.min.z));
  if (r.shadowCenter) out.shadowCenter = new THREE.Vector3(r.shadowCenter.x, r.shadowCenter.y, -r.shadowCenter.z);
  if (r.personAt) out.personAt = fz(r.personAt);
  if (r.water) out.water = { ...r.water, z: -(r.water.z || 0) };
  const cv = r.camera || {};
  out.camera = { ...cv, az: 180 - (cv.az ?? 35), target: fz(cv.target) };
  if (cv.portrait) out.camera.portrait = { ...cv.portrait, az: 180 - (cv.portrait.az ?? cv.az ?? 35), target: fz(cv.portrait.target || cv.target) };
  return out;
}
