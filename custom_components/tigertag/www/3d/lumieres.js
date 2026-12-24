// Bandeaux LED : dessin, effets et lumière projetée autour. Réglage gardé dans l'aménagement : { color, fx, k } ; k : luminosité, 0,1 à 1.
import * as THREE from 'three';
import { M, phys, box, glassMeshes } from './parts.js';
import { tl } from './i18n.js';

export const FX = { fixe: tl('Fixe'), souffle: tl('Respiration'), arc: tl('Arc-en-ciel'), defile: tl('Défilement'), clign: tl('Clignotement doux') };
export const newLed = () => ({ color: '#23c8ff', fx: 'fixe', k: 0.5 });
export const cleanLed = l => l && typeof l === 'object' ? { color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#23c8ff', fx: Object.hasOwn(FX, l.fx) ? l.fx : 'fixe', k: Number.isFinite(l.k) ? Math.max(0.1, Math.min(1, l.k)) : 0.5 } : null;

const N = 64, SPOTS = 4; // points de couleur par bandeau ; shortcut: 4 lumières projetées en tout, créées d'un coup (en changer le nombre recompile toute la scène et fige l'image). Au-delà, un bandeau garde sa lueur au mur sans éclairer les objets
let halo_; const halo = () => halo_ ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) { const v = Math.round(255 * (1 - i / 10) ** 2.4); r.addColorStop(i / 10, `rgb(${v},${v},${v})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.channel = 1; return t; })(); // rond flou, étiré sur la longueur du bandeau
// bandeau de longueur w le long de x, posé dans p à la profondeur z ; [y, zMur] : centre de la lueur peinte sur le mur, sans coût d'éclairage ; sans eux, bandeau mural
export function strip(p, w, z, [y, zw] = [0, 0.03]) {
  const data = new Uint8Array(N * 4).fill(255), tex = new THREE.DataTexture(data, N, 1); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mat = phys({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }), mural = !y, lit = box(p, mat, w, mural ? 0.11 : 0.06, 0.12, 0, 0, z, 0); lit.userData.tex = tex;
  box(p, M.alu, w + 0.1, 0.14, 0.04, 0, -0.03, z - 0.09, 0.01); box(p, M.alu, w + 0.1, 0.03, 0.2, 0, -0.055, z - 0.02, 0.008);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, 0.36)); hit.position.z = z; hit.visible = false; hit.userData.loose = true; p.add(hit); // cible de clic, jamais dessinée
  const R = 4.5, geo = new THREE.PlaneGeometry(1, 2 * R, 3, 1), a = geo.attributes, xs = [-w / 2 - R, -w / 2, w / 2, w / 2 + R], uv1 = new Float32Array(16);
  for (let i = 0; i < 8; i++) { const k = i % 4; a.position.setX(i, xs[k]); a.uv.setX(i, xs[k] / w + 0.5); uv1[i * 2] = [0, 0.5, 0.5, 1][k]; uv1[i * 2 + 1] = i < 4 ? 1 : 0; } geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  const wash = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, alphaMap: halo(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); wash.position.set(0, y, zw); wash.userData.loose = true; wash.raycast = () => {}; glassMeshes.push(wash); p.add(wash);
  return { w, data, tex, mat, lit, hit, wash, mural, key: '' };
}
const col = new THREE.Color(), rgb = [0, 0, 0], hex = h => { rgb[0] = h >> 16; rgb[1] = h >> 8 & 255; rgb[2] = h & 255; };
function paint(s, { color, fx }, t) {
  const key = fx === 'fixe' ? color : ''; if (key && s.key === key) return; s.key = key; hex(parseInt(color.slice(1), 16));
  const all = fx === 'souffle' ? 0.6 + 0.4 * Math.cos(t * 1.5) : fx === 'clign' ? Math.min(1, Math.max(0.12, 0.56 + 1.6 * Math.cos(t * Math.PI))) : 1; // clignotement : un par deux secondes, jamais brusque
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1); let b = all; if (fx === 'arc') hex(col.setHSL(((u * 0.8 - t * 0.08) % 1 + 1) % 1, 1, 0.5).getHex()); else if (fx === 'defile') b = Math.max(0.12, 1 - 2.4 * (((t * 0.3 - u) % 1 + 1) % 1));
    for (let c = 0; c < 3; c++) s.data[i * 4 + c] = rgb[c] * b;
  }
  s.tex.needsUpdate = true;
}
const pool = [], at = new THREE.Vector3();
// à chaque image : list = [{ s: bandeau, led: réglage, on }], t en secondes
export function shine(scene, list, t, night, photo) {
  const lit = list.filter(q => q.on), spots = lit.flatMap(q => lit.length * 2 <= SPOTS ? [[q, -0.3, 1], [q, 0.3, 1]] : [[q, 0, 1.7]]).slice(0, SPOTS);
  for (const { s, led, on } of list) { s.mat.emissiveIntensity = on ? 4.4 * led.k : 0; s.mat.color.set(on ? 0x000000 : 0xb9bab6); if (on) paint(s, led, t); s.wash.visible = on && !photo; s.wash.material.color.setScalar(led.k * (night ? 1.1 : 0.45)); }
  while (spots.length && pool.length < SPOTS) { const l = new THREE.PointLight(0xffffff, 0, 14, 2); l.userData.led = true; pool.push(l); scene.add(l); }
  pool.forEach((l, i) => {
    if (!spots[i]) { l.intensity = 0; return; } const [{ s, led }, x, k] = spots[i], sum = [0, 0, 0], a = Math.round((x + 0.5) * N) - 8; for (let j = a; j < a + 16; j++) for (let c = 0; c < 3; c++) sum[c] += s.data[j * 4 + c] / 4080;
    l.color.setRGB(...sum, THREE.SRGBColorSpace); l.intensity = 10 * led.k * k * Math.min(1, 0.35 + s.w / 26) * (night ? 2 : 1); l.position.copy(s.lit.localToWorld(s.mural ? at.set(x * s.w, 0, 2) : at.set(x * s.w, -1, 0.5)));
  });
}
