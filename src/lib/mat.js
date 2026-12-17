// Material factory: PBR materials from procedural texture sets. Roughness in G, metalness in B (glTF convention).
import * as THREE from 'three';
import * as T from './tex.js';

export function fromSet(set, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, metalnessMap: set.roughnessMap,
    roughness: o.roughness ?? 1, metalness: o.metalness ?? 1, color: o.color ?? 0xffffff,
    side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1,
  });
  if (o.normalScale) m.normalScale.setScalar(o.normalScale);
  if (set.emissiveMap && o.emissive !== false) { m.emissiveMap = set.emissiveMap; m.emissive = new THREE.Color(o.emissiveColor ?? 0xffffff); m.emissiveIntensity = 0; m.userData.night = o.nightIntensity ?? 2.2; }
  return m;
}
export const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.roughness ?? 0.7, metalness: o.metalness ?? 0, side: o.side ?? THREE.FrontSide, envMapIntensity: o.env ?? 1, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 0, transparent: !!o.opacity, opacity: o.opacity ?? 1, flatShading: !!o.flat });

export const stone = (o = {}) => fromSet(T.ashlar(o), o);
export const plaster = (color = '#f2efe8', o = {}) => fromSet(T.surface('plaster', color, o), o);
export const stucco = (color = '#e8e0d0', o = {}) => fromSet(T.surface('stucco', color, o), o);
export const concrete = (color = '#b9b5ad', o = {}) => fromSet(T.surface('concrete', color, o), o);
export const marble = (color = '#f3f1ec', o = {}) => fromSet(T.surface('marble', color, o), o);
export const metal = (color = '#888c90', o = {}) => fromSet(T.surface('metal', color, o), o);
export const paint = (color, o = {}) => fromSet(T.surface('paint', color, o), o);
export const gold = (color = '#e0b44a', o = {}) => fromSet(T.surface('gold', color, o), o);
export const patina = (color = '#6fa89a', o = {}) => fromSet(T.surface('patina', color, o), o);
export const wood = (color = '#6b4a30', o = {}) => fromSet(T.surface('wood', color, o), o);
export const lacquer = (color = '#b3261e', o = {}) => fromSet(T.surface('lacquer', color, o), o);
export const brick = (o = {}) => fromSet(T.brick(o), o);
export const roof = (color, o = {}) => fromSet(T.roofTiles(color, o), o);
export const ground = (kind, o = {}) => fromSet(T.natural(kind, o), o);
export const curtain = (o = {}) => fromSet(T.curtainWall(o), { env: 1.6, ...o });
export const windows = (o = {}) => fromSet(T.punchedWindows(o), o);
export function glass(color = 0x9ab8c8, o = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: o.roughness ?? 0.05, metalness: o.metalness ?? 0.1, transmission: o.transmission ?? 0, transparent: !!o.opacity, opacity: o.opacity ?? 1, envMapIntensity: o.env ?? 1.8, clearcoat: 0.5, side: o.side ?? THREE.FrontSide });
}
export function emissive(color, intensity = 3) { const m = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.5 }); m.userData.night = intensity; return m; }

// Collect materials with userData.night for engine.registerNight.
export function nightList(group) {
  const out = new Set(); group.traverse(o => { const m = o.material; if (m && m.userData && m.userData.night) out.add(m); });
  return [...out].map(m => ({ mat: m, base: m.userData.night, dayGlow: m.userData.dayGlow || 0 }));
}
