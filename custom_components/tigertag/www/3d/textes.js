// Textes au choix : affiche, lettres en relief ou néon. 1 unité = 100 mm ; centré sur (0, 0), dos contre le mur (z = 0).
// Les lettres viennent de assets/polices (contours en 1000e de cadratin), chargées à la demande ; un signe absent est pris dans Montserrat.
import * as THREE from 'three';
import { FONTS } from './polices.js';
import { M, phys, glow, box, rod, plate, reg, glassMeshes } from './parts.js';
import { tl } from './i18n.js';

export { FONTS };
const CAP = 1.6, LINE = 1.75 * CAP, SPARE = 'montserrat', files = {}, fonts = {}; // hauteur d'une capitale et interligne à la taille 1
let late = false, onLate = () => {}; // un texte a été mesuré avant l'arrivée de sa police : la page le refait
export const whenLate = fn => { onLate = fn; };
const fetchFont = k => files[k] ??= fetch(new URL(`assets/polices/${k}.json`, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(f => { fonts[k] = f; made.clear(); if (late) { late = false; onLate(); } }).catch(() => { delete files[k]; console.warn('Police introuvable :', k); });
export const loadFonts = async list => { await Promise.all([...new Set(list.length ? [...list, SPARE] : [])].map(fetchFont)); return list.every(k => fonts[k]); };
export const fontOf = o => Object.hasOwn(FONTS, o.font) ? o.font : TEXTS[o.type].font;
export const cleanText = s => typeof s === 'string' && s.replace(/\r/g, '').replace(/[^\P{C}\n]/gu, '').split('\n').slice(0, 4).map(t => t.trim()).join('\n').trim().slice(0, 60) || 'TigerTag';

// place chaque lettre : { w, h, marks: [{ path, s, x, y }], missing, key }
const made = new Map();
function lay(o) {
  const txt = cleanText(o.txt), k = fontOf(o), id = `${k}|${txt}`, old = made.get(id); if (old) return old;
  const f = fonts[k] || fonts[SPARE], marks = [], missing = new Set(), rows = txt.split('\n'); if (!fonts[k]) late = true;
  if (!f) return { w: Math.max(...rows.map(r => r.length)) * CAP * 0.9, h: rows.length * LINE, marks, missing, key: '' }; // en attendant la police
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  rows.forEach((row, i) => {
    let x = 0, prev = ''; const line = [], s = CAP / f.cap;
    for (const ch of row) {
      if (/\s/.test(ch)) { x += f.space * s; prev = ''; continue; }
      const q = f.g[ch] ? f : fonts[SPARE]?.g[ch] ? fonts[SPARE] : null; if (!q) { missing.add(ch); continue; }
      const z = CAP / q.cap, [adv, path] = q.g[ch]; x += (q === f && f.kern[prev + ch] || 0) * z; line.push({ path, s: z, x, y: -i * LINE }); x += adv * z; prev = q === f ? ch : '';
    }
    for (const m of line) { m.x -= x / 2; let n = 0; for (const v of m.path.match(/-?\d+/g) || []) if (n++ % 2) { y0 = Math.min(y0, m.y + v * m.s); y1 = Math.max(y1, m.y + v * m.s); } else { x0 = Math.min(x0, m.x + v * m.s); x1 = Math.max(x1, m.x + v * m.s); } }
    marks.push(...line);
  });
  if (!marks.length) x0 = y0 = -1, x1 = y1 = 1; for (const m of marks) { m.x -= (x0 + x1) / 2; m.y -= (y0 + y1) / 2; }
  const out = { w: x1 - x0, h: y1 - y0, marks, missing, key: id }; made.set(id, out); return out;
}
export const missing = o => [...lay(o).missing].join(' '), drawn = o => lay(o).key;

function outlines({ marks }) { // contours et trous, prêts à extruder
  const all = []; for (const { path, s, x, y } of marks) {
    const p = new THREE.ShapePath(); for (const [, c, n] of path.matchAll(/([MLQC])([^MLQCZ]*)/g)) { const v = n.trim().split(/\s+/).map((q, i) => i % 2 ? y + q * s : x + q * s); if (c === 'M') p.moveTo(...v); else if (c === 'L') p.lineTo(...v); else if (c === 'Q') p.quadraticCurveTo(...v); else p.bezierCurveTo(...v); }
    all.push(...p.toShapes(true));
  } return all;
}
const paint = (c, { marks }, w, h, k, style) => { c.fillStyle = style; for (const m of marks) { c.setTransform(m.s * k, 0, 0, -m.s * k, w / 2 + m.x * k, h / 2 - m.y * k); c.fill(new Path2D(m.path)); } c.setTransform(1, 0, 0, 1, 0, 0); };
const EDGE = 0.9; // marge de l'affiche

function poster(g, o) {
  const t = lay(o), W = t.w + 2 * EDGE, H = t.h + 2 * EDGE;
  for (const [w, h, x, y] of [[W + 0.3, 0.15, 0, H / 2 + 0.075], [W + 0.3, 0.15, 0, -H / 2 - 0.075], [0.15, H, W / 2 + 0.075, 0], [0.15, H, -W / 2 - 0.075, 0]]) box(g, M.black, w, h, 0.22, x, y, 0.11, 0.02);
  plate(g, W, H, 0, 0, 0.1, (c, w, h) => { const k = w / W; c.fillStyle = o.color2; c.fillRect(0, 0, w, h); c.strokeStyle = o.color; c.lineWidth = 0.06 * k; c.strokeRect(0.3 * k, 0.3 * k, w - 0.6 * k, h - 0.6 * k); paint(c, t, w, h, k, o.color); }, Math.min(200, 4096 / Math.max(W, H))).material.roughness = 0.6;
}
function relief(g, o) {
  const s = outlines(lay(o)); if (!s.length) return;
  const m = reg(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 4 }), phys({ color: o.color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }))); m.position.z = 0.05; g.add(m);
}
const LINEAR = ['tiltneon', 'caveat', 'pacifico']; // lettres d'un seul trait : le trait lui-même est le tube ; les autres sont suivies par leur contour
function neon(g, o) { // tubes allumés, tenus par des entretoises ; lueur peinte sur le mur, sans vraie lumière (en ajouter une recompile toute la scène)
  const t = lay(o), z = 0.32, R = 3, W = t.w + 2 * R, H = t.h + 2 * R, lit = glow(o.color, 1.25, true), all = outlines(t), whole = LINEAR.includes(fontOf(o)); lit.color.set(0x161616); lit.roughness = 0.35;
  const tube = geo => { const m = new THREE.Mesh(geo, lit); g.add(m); glassMeshes.push(m); }; // hors de l'occlusion : elle salirait un tube allumé
  if (whole && all.length) tube(new THREE.ExtrudeGeometry(all, { depth: 0.02, bevelEnabled: true, bevelSize: 0.05, bevelOffset: -0.05, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, z - 0.01));
  for (const s of all) for (const c of [s, ...s.holes]) {
    const p = c.getPoints(4).map(v => new THREE.Vector3(v.x, v.y, z)).filter((v, i, a) => !i || v.distanceToSquared(a[i - 1]) > 4e-4); if (p.length > 2 && p[0].distanceToSquared(p.at(-1)) < 4e-4) p.pop(); if (p.length < 3) continue;
    if (c === s) rod(g, M.black, 0.022, z - 0.08, 'z', p[0].x, p[0].y, z / 2 - 0.04, 8); if (whole) continue;
    const curve = new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.12); tube(new THREE.TubeGeometry(curve, Math.min(400, Math.max(24, Math.round(curve.getLength() / 0.07))), 0.045, 7, true));
  }
  const wash = plate(g, W, H, 0, 0, 0.03, (c, w, h) => { // lettres épaissies et floues : leur ombre portée, elles-mêmes hors du cadre
    const k = w / W; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.shadowColor = o.color; c.shadowOffsetX = 3 * w; c.lineJoin = 'round';
    for (const [fat, blur, a] of [[1.1, 2.6, 0.5], [0.4, 0.9, 0.35]]) { c.globalAlpha = a; c.shadowBlur = blur * k; const all = new Path2D(); for (const m of t.marks) all.addPath(new Path2D(m.path), new DOMMatrix([m.s * k, 0, 0, -m.s * k, w / 2 + m.x * k - 3 * w, h / 2 - m.y * k])); c.lineWidth = fat * k; c.stroke(all); c.fill(all); }
  }, Math.min(40, 1024 / Math.max(W, H)), { glow: 0.7 });
  Object.assign(wash.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, roughness: 1, specularIntensity: 0 }); wash.material.userData.lamp = true; wash.userData.loose = true; wash.receiveShadow = false; wash.raycast = () => {}; glassMeshes.push(wash);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, 0.5)); hit.position.z = z; hit.visible = false; hit.userData.lamp = o.id; hit.userData.loose = true; g.add(hit); // cible de clic, jamais dessinée
  return { lamp: true };
}
const sized = edge => o => { const t = lay(o), k = o.k || 1; return [(t.w + edge) * k, (t.h + edge) * k]; };
const base = { wall: true, high: true, decor: true, text: true, turn: 0, grow: [0.3, 4] };
export const TEXTS = {
  affiche: { ...base, name: tl('Affiche'), build: poster, size: sized(2 * EDGE + 0.3), font: 'bebas', c: ['#f4efe2', '#1f4a5c'], names: [tl('Texte'), tl('Fond')] },
  relief: { ...base, name: tl('Lettres en relief'), build: relief, size: sized(0.1), font: 'montserrat', c: ['#e06a1c'], names: [tl('Couleur')] },
  neon: { ...base, name: tl('Néon'), build: neon, size: sized(0.2), font: 'tiltneon', c: ['#ff5a14'], names: [tl('Couleur')] },
};
