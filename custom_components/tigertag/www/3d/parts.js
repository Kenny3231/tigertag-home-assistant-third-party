// Matières et formes de base partagées par la pièce et les racks. 1 unité = 100 mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { num } from './i18n.js';

export const phys = o => new THREE.MeshPhysicalMaterial(o);
export const rep = (t, x, y) => { const q = t.clone(); q.repeat.set(x, y); q.needsUpdate = true; return q; };
export const M = {
  steel: phys({ color: 0xc9cdd1, metalness: 1, roughness: 0.24, roughnessMap: null }),
  alu: phys({ color: 0xb4b8bc, metalness: 1, roughness: 0.55, roughnessMap: T.brushedRough }),
  black: phys({ color: 0x17181a, roughness: 0.5, normalMap: rep(T.grainNormal, 3, 3), normalScale: new THREE.Vector2(0.25, 0.25) }),
  gloss: phys({ color: 0x070708, roughness: 0.08, clearcoat: 1 }),
  shell: phys({ color: 0x8d9196, metalness: 0.75, roughness: 0.42, normalMap: rep(T.grainNormal, 4, 4), normalScale: new THREE.Vector2(0.18, 0.18) }),
  inner: phys({ color: 0x1c1d1f, roughness: 0.65 }),
  rubber: phys({ color: 0x0c0c0d, roughness: 0.9 }),
  oak: phys({ map: rep(T.deskMap, 1, 1), roughness: 1, roughnessMap: T.woodRough, clearcoat: 0.12, clearcoatRoughness: 0.45 }),
  powder: phys({ color: 0x1b1d1f, roughness: 0.62, metalness: 0.3, normalMap: rep(T.grainNormal, 6, 6), normalScale: new THREE.Vector2(0.35, 0.35) }),
  white: phys({ color: 0xe9e9e6, roughness: 0.4 }),
  copper: phys({ color: 0xc46a35, metalness: 0.9, roughness: 0.32 }),
  gold: phys({ color: 0xb8862f, metalness: 0.65, roughness: 0.62, normalMap: rep(T.grainNormal, 5, 5), normalScale: new THREE.Vector2(0.8, 0.8) }),
};
export const glass = (color, opacity, rough = 0.03) => phys({ color, transparent: true, opacity, roughness: rough, depthWrite: false, side: THREE.DoubleSide });
export const glow = (color, k, lamp) => { const m = phys({ color: 0x000000, emissive: color, emissiveIntensity: k }); if (lamp) m.userData.lamp = true; return m; }; // lamp : s'éteint avec l'interrupteur de l'objet

export const glassMeshes = [];
export const reg = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; if (m.material.transparent) { m.castShadow = false; m.renderOrder = 2; glassMeshes.push(m); } return m; };
export function box(p, mat, w, h, d, x, y, z, r = 0.02) {
  const m = reg(new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), mat));
  m.position.set(x, y, z); p.add(m); return m;
}
export function rod(p, mat, r, len, axis, x, y, z, seg = 32) {
  const g = new THREE.CylinderGeometry(r, r, len, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
  const m = reg(new THREE.Mesh(g, mat)); m.position.set(x, y, z); p.add(m); return m;
}
export function extr(p, mat, shape, depth, x, y, z, bevel = 0.02) {
  const m = reg(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40 }), mat));
  m.position.set(x, y, z); p.add(m); return m;
}
export const rr = (w, h, r, C = THREE.Shape) => { const s = new C(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
export function plate(p, w, h, x, y, z, draw, px = 200, o = {}) {
  const t = T.label(Math.round(w * px), Math.round(h * px), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.glow ? phys({ color: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow, roughness: 0.15 }) : phys({ map: t, roughness: 0.5, alphaTest: o.cut ? 0.4 : 0 }));
  m.position.set(x, y, z); m.receiveShadow = true; m.userData.tex = t; p.add(m); return m;
}
export const FONT = 'Bahnschrift, "DIN Alternate", Arial, sans-serif';
export const text = (str, size, color, bg) => (c, w, h) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.fillStyle = color; c.font = `600 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, w / 2, h / 2 + size * 0.06); };

export const ROD = 0.06;
// ── Hygromètre ──────────────────────────────────────────────────────────────
export function hygro(p, x, y, z, temp, hum) {
  box(p, M.white, 0.9, 0.62, 0.12, x, y, z, 0.05);
  plate(p, 0.76, 0.46, x, y, z + 0.063, (c, w, h) => { c.fillStyle = '#b9c2b4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b201b'; c.textAlign = 'center'; c.font = `600 ${h * 0.5}px ${FONT}`; c.fillText(hum + ' %', w / 2, h * 0.52); c.font = `600 ${h * 0.28}px ${FONT}`; c.fillText(num(+temp) + ' °C', w / 2, h * 0.88); }, 400);
}


// ── Plastique imprimé : fines stries de couches, effacées de loin pour ne pas moirer ──
export function printed(color, o = {}) {
  const m = phys({ color, roughness: 0.58, specularIntensity: 0.7, clearcoat: 0.05, clearcoatRoughness: 0.7, ...o });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHaut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaut = (modelMatrix * vec4(position, 1.0)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHaut;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float f = vHaut * 125.0, w = fwidth(f); vec3 haut = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float k = (1.0 - smoothstep(0.25, 0.7, w)) * (1.0 - abs(dot(normal, haut))); normal = normalize(normal + haut * cos(f * 6.2832) * 0.22 * k); }`);
  };
  m.customProgramCacheKey = () => 'imprime'; return m;
}
// profil vu de côté (z vers l'avant, y vers le haut), étiré sur la largeur w et centré en x
export function side(p, mat, pts, w, x, bevel = 0.015) { const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), m = extr(p, mat, s, w - 2 * bevel, x + w / 2 - bevel, 0, 0, bevel); m.rotation.y = -Math.PI / 2; return m; }
export function cable(p, pts, r = 0.028, mat = M.rubber) { const m = reg(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), false, 'centripetal'), 48, r, 8), mat)); p.add(m); return m; }
// logo TigerTag d'une seule couleur, découpé
const tiger = await T.image('assets/logo_tigertag.svg');
export const drawLogo = (c, x, y, w, color = '#fff') => { if (!tiger) return; const q = document.createElement('canvas'), h = w * tiger.height / tiger.width; q.width = Math.ceil(w); q.height = Math.ceil(h); const d = q.getContext('2d'); d.drawImage(tiger, 0, 0, q.width, q.height); d.globalCompositeOperation = 'source-in'; d.fillStyle = color; d.fillRect(0, 0, q.width, q.height); c.drawImage(q, x - w / 2, y - h / 2); };
export const cut = (p, w, h, x, y, z, draw, px = 300) => { const m = plate(p, w, h, x, y, z, draw, px, { cut: true }); m.material.alphaToCoverage = true; return m; };
