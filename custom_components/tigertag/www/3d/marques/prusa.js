// Prusa : 12 imprimantes, le MMU3 et les porte-bobines de la XL. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glow, box, rod, cable, cut, FONT } from '../parts.js';
import { V, Y0, metal, paint, frame, shell, door, screen, coreXY, gantry, hub } from './base.js';
import { tl } from '../i18n.js';

const I3 = { look: 'i3', W: 5.00, D: 5.50, H: 4.00, bed: 2.5, col: [0.27, 0.1], open: true, solo: true, ams: ['mmu3'] };
const XL = { look: 'xl', W: 5.70, D: 6.60, H: 5.90, bed: 3.6, rise: 2.95 }, MINI = { look: 'mini', W: 3.80, D: 3.30, H: 3.80, bed: 1.8, col: [0.24, 0.24], open: true, mono: true, solo: true, ams: [] };
// solo : vendue sans module, avec une bobine externe ; trim : pièces orange en haut et en bas des axes Z ; old : tête et écran des MK3S+ et MK2.5S
export const PRUSA = {
  c1:    { name: 'CORE One', look: 'core', W: 4.15, D: 4.44, H: 5.55, bed: 2.5, solo: true, ams: ['mmu3c'] },
  xl:    { ...XL, name: 'XL', tools: 0, solo: true, ams: [] },
  xl2:   { ...XL, name: tl('XL 2 têtes'), tools: 2, ams: ['rack_xl2'] },
  xl5:   { ...XL, name: tl('XL 5 têtes'), tools: 5, ams: ['rack_xl5'] },
  mk4s:  { ...I3, name: 'MK4S', label: 'MK4S' },
  mk4:   { ...I3, name: 'MK4', label: 'MK4', trim: true },
  mk39s: { ...I3, name: 'MK3.9S', label: 'MK3.9S', trim: true },
  mk39:  { ...I3, name: 'MK3.9', label: 'MK3.9', trim: true },
  mk3s:  { ...I3, name: 'MK3S+', label: 'i3 MK3S+', trim: true, old: true },
  mk25s: { ...I3, name: 'MK2.5S', label: 'i3 MK2.5S', trim: true, old: true, rods: true },
  minip: { ...MINI, name: 'MINI+' },
  mini:  { ...MINI, name: 'MINI' },
};
// left : débord à gauche du centre ; vol : volumes occupés [x0, x1, z0, z1, bas, haut], comme solids() dans layout.js
export const PRUSA_AMS = {
  mmu3:     { name: 'MMU3', kind: 'fixe', W: 5.0, D: 5.5, H: 2.65, n: 5, vol: [[-2.05, 2.05, -2.35, 0.05, 4.0, 6.65]] },
  mmu3c:    { name: 'MMU3', kind: 'caisse', W: 4.0, D: 2.9, H: 2.3, n: 5 },
  rack_xl2: { name: tl('Porte-bobines latéral'), kind: 'fixe', W: 6.45, left: 3.6, D: 6.6, H: 2.95, n: 2, vol: [[-3.6, -2.8, -0.8, 1.4, 0.5, 5.42], [-1.8, -0.3, -3.35, -1.9, 6, 9]] },
  rack_xl5: { name: tl('Porte-bobines latéraux'), kind: 'fixe', W: 7.2, D: 6.6, H: 2.95, n: 5, vol: [[-3.6, -2.8, -2.6, 1.4, 0.5, 5.42], [2.8, 3.6, -0.8, 1.4, 0.5, 5.42], [-1.8, 1.8, -3.35, -1.9, 6, 9]] },
};

// ── Marquages simplifiés (à revoir avant tout partage) ──────────────────────
const OR = '#f36c21', orange = paint(0xe85000, 0.55), skin = () => metal(0x1d1e20, 0.25, 0.62);
const word = (c, str, x, y, size, color, align = 'left') => { c.fillStyle = color; c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); };
const tag = (model, k = 0.24) => (c, w, h) => { word(c, 'ORIGINAL', w * 0.12, h * 0.1, w * k * 0.62, '#9a9da1'); word(c, 'PRUSA', w * 0.12, h * 0.21, w * k, '#eef0f1'); word(c, model, w * 0.12, h * 0.33, w * k, OR); };
// boîtier d'écran incliné : texte vertical à gauche, molette à droite
function panel(g, name, x, y, z, { mat = M.black, k = 1, tilt = -0.65 } = {}) {
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.x = tilt; p.scale.setScalar(k); g.add(p);
  box(p, mat, 1.72, 0.72, 0.2, 0, 0, 0, 0.06); rod(p, M.black, 0.13, 0.14, 'z', 0.68, -0.08, 0.15, 24);
  const s = cut(p, 0.62, 0.13, -0.74, 0, 0.104, (c, w, h) => { word(c, 'PRUSA', 2, h * 0.55, h * 0.8, '#eef0f1'); word(c, name, w * 0.98, h * 0.55, h * 0.8, mat === orange ? '#eef0f1' : OR, 'right'); }, 300); s.rotation.z = Math.PI / 2;
  return screen(p, { x: -0.06, y: 0, z: 0.08, k: 0.78, d: 0.06 });
}

// ── MK4, MK3.9, MK3S+ et MK2.5S : cadre plat, tiges lisses, bouts de poutre orange ──
function i3(t, g) {
  const { W, D, H, old } = t, cz = -D * 0.17, cx = W * 0.33, mat = skin(), trim = t.trim ? orange : M.black, zr = cz + 0.32, deck = 1.02, hd = D / 2;
  frame(g, mat, { w: 2 * cx + 0.5, h: H - 0.3, r: 0.05, n: 4, hole: [2 * cx - 0.5, H - 1.2, 0.08, 0, -0.03], depth: 0.1, z: cz - 0.05, y: 0.28 + (H - 0.3) / 2, bevel: 0.015 });
  cut(g, 1.5, 0.28, -cx + 0.95, H - 0.26, cz + 0.07, (c, w, h) => word(c, 'PRUSA', 2, h * 0.54, h * 0.95, '#3a3c3f'), 200);
  for (const q of [-1, 1]) {
    box(g, trim, 0.5, 0.14, 0.5, q * cx, H - 0.1, cz + 0.26, 0.03); box(g, trim, 0.52, 0.34, 0.56, q * cx, 0.5, cz + 0.3, 0.04); box(g, M.black, 0.46, 0.32, 0.46, q * cx, 0.18, cz + 0.3, 0.03);
    rod(g, M.steel, 0.045, H - 0.7, 'y', q * (cx + 0.1), H / 2 + 0.22, zr); rod(g, metal(0x9a9da0, 0.8, 0.45), 0.035, H - 0.9, 'y', q * (cx - 0.12), H / 2 + 0.2, zr);
    if (t.rods) { for (const y of [0.24, 0.44]) rod(g, metal(0x9a9da0, 0.8, 0.45), 0.045, D - 0.7, 'z', q * 1.0, y, 0.1); } else box(g, M.black, 0.3, 0.3, D - 0.7, q * 1.0, 0.36, 0.1, 0.02);
    rod(g, M.steel, 0.04, D - 0.9, 'z', q * 0.6, 0.6, 0.1);
  }
  for (const z of [hd - 0.3, -hd + 0.45]) { box(g, mat, 2.4, 0.34, 0.08, 0, 0.42, z, 0.02); for (const q of [-1, 1]) box(g, M.rubber, 0.3, 0.2, 0.2, q, 0.1, z, 0.03); }
  box(g, mat, 0.5, 2.3, 1.05, cx + 0.32, 1.45, cz - 0.62, 0.03); // alimentation, grille sur le flanc
  const vent = cut(g, 0.8, 1.7, cx + 0.575, 1.6, cz - 0.62, (c, w, h) => { c.fillStyle = '#4c4f53'; for (let y = 6; y < h; y += 15) for (let x = 6; x < w; x += 15) c.fillRect(x, y, 7, 7); }, 140); vent.rotation.y = Math.PI / 2;
  box(g, mat, 0.36, 1.5, 1.2, -cx + 0.05, 1.3, cz - 0.7, 0.04); // carte électronique
  const o = gantry(g, { ...t, deck, len: 2 * cx + 0.4, bedMat: M.black, sheet: metal(old ? 0x232426 : 0x3a3937, 0.25, 0.6),
    head: old ? { w: 0.62, h: 0.92, d: 0.56, y: 0.02, r: 0.05, mat: M.black, fan: [-0.16, 0.2], draw: (c, w, h) => { word(c, 'PRUSA', w / 2, h * 0.12, w * 0.2, '#c9ccce', 'center'); }, extra: h => box(h, metal(0x2f3134, 0.6, 0.4), 0.46, 0.46, 0.42, 0, 0.66, -0.02, 0.03) }
      : { w: 0.72, h: 1.26, d: 0.56, y: 0.14, r: 0.05, mat: M.black, fan: [-0.18, 0.2], draw: tag(t.label), extra: h => box(h, M.black, 0.5, 0.18, 0.4, 0, 0.82, 0.05, 0.04) },
    ends(a) {
      for (const y of [-0.2, 0.2]) rod(a, M.steel, 0.042, 2 * cx, 'x', 0, y, 0);
      rod(a, M.rubber, 0.02, 2 * cx, 'x', 0, 0.05, 0.05);
      for (const q of [-1, 1]) box(a, orange, 0.44, 0.74, 0.44, q * cx, 0, 0.04, 0.05);
      box(a, orange, 0.5, 0.36, 0.34, -cx - 0.42, 0.14, 0.02, 0.04); box(a, metal(0xa9acb0, 0.6, 0.4), 0.36, 0.36, 0.36, -cx - 0.42, -0.06, -0.3, 0.03);
    },
    hose: (m, a) => [m.add(V(0, -0.25, -0.35)), m.clone().add(V(-0.1, 0.15, -0.35)), V(m.x * 0.6 - 0.3, m.y - 0.2, cz - 0.45), V(-0.5, 1.9, cz - 1.0), V(-cx + 0.5, 1.5, cz - 0.85), V(-cx + 0.1, 1.6, cz - 0.7)] });
  o.screen = panel(g, t.label.replace('i3 ', ''), -0.1, 0.42, hd - 0.05, { mat: old ? orange : M.black });
  return o;
}
// ── MINI et MINI+ : une seule colonne à droite, écran orange vertical ───────
function mini(t, g) {
  const { W, D, H } = t, cz = -D * 0.17, x1 = W * 0.36, mat = skin(), zr = cz + 0.32, hd = D / 2;
  box(g, mat, 0.95, 0.4, 1.35, x1 + 0.05, 0.28, cz - 0.05, 0.05); box(g, mat, 0.42, H - 0.55, 0.36, x1, 0.4 + (H - 0.55) / 2, cz - 0.08, 0.03); box(g, M.black, 0.38, 0.4, 0.4, x1 - 0.2, H - 0.2, cz + 0.06, 0.03);
  for (const x of [-0.42, -0.18]) rod(g, M.steel, 0.045, H - 0.8, 'y', x1 + x + 0.1, H / 2 + 0.05, zr);
  cut(g, 0.26, 0.5, x1 + 0.06, H - 0.85, cz + 0.104, (c, w, h) => { c.fillStyle = '#e8c21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; for (const y of [0.18, 0.5, 0.82]) { c.beginPath(); c.moveTo(w / 2, h * (y - 0.1)); c.lineTo(w * 0.72, h * (y + 0.07)); c.lineTo(w * 0.28, h * (y + 0.07)); c.fill(); } }, 200);
  box(g, mat, 1.5, 0.34, D - 0.7, -0.15, 0.32, 0.05, 0.06); for (const x of [-0.75, 0.45]) for (const z of [-1, 1]) box(g, M.rubber, 0.24, 0.15, 0.24, x, 0.075, z * (hd - 0.55), 0.03);
  cut(g, 1.0, 0.26, -0.2, 0.32, hd - 0.294, (c, w, h) => { word(c, 'ORIGINAL', 2, h * 0.28, h * 0.32, '#54575b'); word(c, 'PRUSA', 2, h * 0.68, h * 0.42, '#54575b'); word(c, 'MINI', w * 0.98, h * 0.54, h * 0.9, '#54575b', 'right'); }, 250);
  const o = gantry(g, { ...t, deck: 0.78, len: 3, bedMat: M.black, sheet: metal(0x55565a, 0.35, 0.55),
    head: { w: 0.42, h: 0.62, d: 0.42, y: -0.08, r: 0.04, mat: M.black, fan: [-0.1, 0.13], extra: h => rod(h, M.copper, 0.05, 0.16, 'y', 0, 0.3, 0.1) },
    ends(a) {
      for (const y of [-0.12, 0.12]) rod(a, M.steel, 0.04, 2.9, 'x', -0.25, y, 0);
      box(a, orange, 0.34, 0.5, 0.36, -1.62, 0, 0, 0.04); box(a, orange, 0.62, 0.6, 0.36, 1.18, 0, 0, 0.04); const m = box(a, M.black, 0.42, 0.42, 0.4, 0.98, 0, 0.32, 0.03); m.rotation.z = Math.PI / 4;
    },
    hose: (m, a) => [m, m.clone().add(V(0.06, 0.55, -0.1)), V((m.x + 1) / 2 + 0.1, m.y + 1.0, a.z + 0.1), V(0.98, a.y + 0.75, a.z + 0.2), V(1.0, a.y + 0.25, a.z + 0.3)] });
  const p = new THREE.Group(); p.position.set(1.32, 0.68, hd - 0.35); p.rotation.set(-0.42, 0, -0.06); g.add(p); box(p, orange, 0.68, 1.22, 0.16, 0, 0, 0, 0.07); box(p, M.gloss, 0.56, 0.72, 0.03, 0, 0.16, 0.08, 0.02); rod(p, M.black, 0.13, 0.12, 'z', 0, -0.4, 0.12, 24);
  o.screen = screen(p, { x: 0, y: 0.22, z: 0.08, k: 0.44, d: 0.04 }); return o;
}
// ── CORE One : caisson noir, filet orange à droite de la porte, écran en saillie dessous ──
function core(t, g) {
  const { W, D } = t, f = 0.12, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = skin(), dw = W - 0.5, dh = H - 1.2, dy = f + 0.82 + dh / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.16, f, 'y', x * (hw - 0.45), f / 2, z * (hd - 0.45));
  shell(g, { W, H, D, y0: f, r: 0.2, n: 2, bevel: 0.14, door: [dw - 0.06, dh - 0.06, 0.06, dy], mat }); box(g, mat, W - 0.7, 0.05, D - 0.6, 0, top - 0.02, 0, 0.02);
  door(g, { w: dw, h: dh, r: 0.06, y: dy, z: hd + 0.004, rim: 0.2, tint: 0.24 }); box(g, orange, 0.17, dh, 0.09, dw / 2 - 0.09, dy, hd + 0.07, 0.02);
  for (const [y, a, b] of [[dy + dh / 2 - 0.65, 'CORE', 'ONE'], [dy - dh / 2 + 0.55, 'PRUSA', '']]) { const s = cut(g, 0.9, 0.15, -dw / 2 + 0.1, y, hd + 0.06, (c, w, h) => { word(c, a, 2, h * 0.55, h * 0.9, b ? OR : '#eef0f1'); word(c, b, w * 0.98, h * 0.55, h * 0.9, '#eef0f1', 'right'); }, 260); s.rotation.z = Math.PI / 2; }
  const o = coreXY(g, { ...t, H, y0: f, drop: 1.05, wall: M.inner, sheet: M.gold, head: { w: 0.66, h: 1.0, d: 0.54, y: 0.08, r: 0.05, mat: M.black, fan: [-0.14, 0.17], draw: tag('CORE', 0.22) } });
  box(g, glow(0x59a8ff, 4, true), dw - 1.0, 0.03, 0.03, 0, dy - dh / 2 + 0.16, hd - 0.4, 0);
  o.screen = panel(g, 'C1', -0.35, 0.52, hd + 0.13, { tilt: -0.35, k: 0.95 }); return o;
}
// ── XL : cadre ouvert, deux gros longerons en haut, têtes garées au fond, faisceaux en boucle ──
const TX = i => (i - 2) * 0.72;
function xl(t, g) {
  const { W, D, tools } = t, f = 0.12, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = skin(), wire = (p, pts) => { cable(p, pts, 0.075); const i = Math.floor(pts.length / 2); for (const k of [i - 1, i + 1]) rod(p, orange, 0.105, 0.07, 'y', ...pts[k], 16); };
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) rod(g, M.rubber, 0.16, f, 'y', x * (hw - 0.3), f / 2, z * (hd - 0.3));
    box(g, mat, 0.42, 0.4, D, x * (hw - 0.21), f + 0.2, 0, 0.03); box(g, mat, 0.46, 0.6, D - 0.2, x * (hw - 0.23), top - 0.3, -0.05, 0.04);
    box(g, mat, 0.16, H - 0.9, D * 0.56, x * (hw - 0.4), f + H / 2 - 0.05, -hd + D * 0.28 + 0.1, 0.02); box(g, orange, 0.12, H - 1.0, 0.1, x * (hw - 0.4), f + H / 2 - 0.05, -hd + D * 0.56 + 0.16, 0.02);
  }
  box(g, mat, W - 0.8, 0.34, 0.3, 0, f + 0.17, hd - 0.15, 0.03); box(g, mat, W - 0.9, 0.4, 0.2, 0, top - 0.3, -hd + 0.12, 0.02);
  const o = coreXY(g, { ...t, W: W - 0.6, D: D - 0.3, H, y0: f, drop: 0.42, shut: false, front: 0.85, back: mat, label: null, rail: metal(0x4a3a36, 0.4, 0.5), sheet: metal(0x3a3937, 0.25, 0.6), head: { w: 0.52, h: 0.74, d: 0.44, y: 0.04, r: 0.04, mat: M.black, draw: tag('XL', 0.22), extra: h => box(h, M.black, 0.34, 0.62, 0.36, 0, 0.72, 0.02, 0.04) } });
  cut(g, 1.5, 0.36, 0, f + H * 0.72, -hd + 0.375, (c, w, h) => { word(c, 'ORIGINAL', 2, h * 0.18, h * 0.26, '#8d9094'); word(c, 'PRUSA', 2, h * 0.66, h * 0.52, '#eef0f1'); word(c, 'XL', w * 0.66, h * 0.62, h * 0.68, OR); }, 250);
  const zd = -hd + 0.95, loop = [[0, 0.85, 0], [0, 1.6, 0.05], [0, 2.75, -0.1], [0, 3.05, -0.35], [0, 2.7, -0.62], [0, 1.4, -0.72], [0, 0.35, -0.75]];
  for (let i = 0; i < tools; i++) { const d = new THREE.Group(); d.position.set(TX(i), o.gy, zd); g.add(d); box(d, M.black, 0.46, 1.3, 0.44, 0, 0.3, 0, 0.04); rod(d, M.copper, 0.05, 0.12, 'y', 0, -0.4, 0.05, 16); wire(d, loop); o.docks.push({ obj: d, at: V(TX(i), o.gy + 0.95, zd) }); }
  const { pose, mouth } = o, mz = cable(g, [[0, 6, 0], [0, 8, 0]], 0.075); // faisceau de la tête en service : il suit la tête
  o.mouth = () => mouth().add(V(0, 0.62, -0.08));
  o.pose = (x, z, k) => { pose(x, z, k); const m = o.mouth(); mz.geometry.dispose(); mz.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([m.clone().add(V(-0.08, -0.05, -0.05)), m.clone().add(V(-0.1, 0.9, -0.15)), V(m.x * 0.7 - 0.08, top + 2.6, (m.z + zd) / 2 - 0.2), V(m.x * 0.3 - 0.1, top + 2.4, zd - 0.3), V(-0.1, top + 1.0, -hd + 0.25), V(-0.1, top - 0.3, -hd + 0.2)], false, 'centripetal'), 64, 0.075, 8); };
  o.arch = top + 2.4; o.screen = panel(g, 'XL', -0.1, f + 0.34, hd + 0.05, { tilt: -0.4, k: 0.95 }); return o;
}
const LOOKS = { i3, mini, core, xl };
for (const t of Object.values(PRUSA)) t.build = LOOKS[t.look];

// ── MMU3 : sélecteur à cinq voies ; au-dessus du cadre des MK, ou sur la CORE One ──
function mmu(g, x, y, z, leds, turn = 0) { // rend les cinq sorties, en coordonnées de g
  const u = new THREE.Group(); u.position.set(x, y, z); u.rotation.set(0.3, turn, 0); g.add(u); box(u, M.black, 1.95, 0.34, 0.8, 0, 0, 0, 0.05); box(u, M.black, 1.5, 0.22, 0.36, 0, 0.24, 0.05, 0.05); rod(u, M.steel, 0.03, 1.8, 'x', 0, 0.2, 0.32);
  cut(u, 1.6, 0.26, 0, -0.01, 0.404, (c, w, h) => { for (let i = 0; i < 5; i++) word(c, String(i + 1), w * (0.16 + i * 0.17), h * 0.22, h * 0.36, '#eef0f1', 'center'); word(c, 'ORIGINAL PRUSA', w * 0.06, h * 0.72, h * 0.4, '#c9ccce'); word(c, 'MMU3', w * 0.94, h * 0.72, h * 0.44, OR, 'right'); }, 250);
  for (let i = 0; i < 5; i++) { const l = glow(0xffffff, 2.5); leds.push(l); box(u, l, 0.05, 0.02, 0.05, (i - 2) * 0.27, 0.36, 0.12, 0); }
}
function mmu3(t, g) { // cinq bobines sur un axe au-dessus du cadre : aucune place prise sur la table
  const H = I3.H, cz = -I3.D * 0.17, y = H + 1.62, z = cz - 0.4, slots = [], leds = [];
  for (const q of [-1, 1]) { box(g, M.black, 0.08, 1.74, 0.34, q * 1.92, H + 0.87, z + 0.12, 0.02); box(g, M.black, 0.3, 0.1, 0.6, q * 1.82, H + 0.03, cz - 0.1, 0.02); }
  rod(g, M.black, 0.2, 3.8, 'x', 0, y, z); mmu(g, 0, H + 0.26, cz + 0.42, leds);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.735, u = (i - 2) * 0.27; slots.push({ base: V(x, y, z), half: 0, rollers: 0, hub: true, dir: 1, ptfe: 3, feed: [V(u, H + 0.62, cz + 0.36), V(u * 0.9, H + 0.5, cz + 0.55), V(u * 0.6, H + 0.75, cz + 0.85)] }); }
  return { slots, leds, direct: true };
}
function mmu3c(t, g) { // berceaux bas, sélecteur derrière les bobines
  const { W, D, n } = t, f = D / 2, z0 = f - 1.12, slots = [], leds = [];
  box(g, M.black, W, 0.14, 2.2, 0, 0.09, z0, 0.04); for (const q of [-1, 1]) box(g, M.black, 0.1, 0.6, 1.9, q * (W / 2 - 0.05), 0.4, z0, 0.03);
  for (const q of [-1, 1]) { rod(g, M.steel, 0.09, W - 0.2, 'x', 0, 0.28, z0 + q * 0.55); box(g, M.black, 0.1, 1.5, 0.2, q * 0.8, 0.8, -f + 0.3, 0.02); }
  mmu(g, 0, 1.72, -f + 0.42, leds, Math.PI);
  for (let i = 0; i < n; i++) { const x = (i - 2) * 0.77, u = (i - 2) * 0.27; slots.push({ base: V(x, 0.28, z0), half: 0.55, rollers: 0.09, back: true, dir: 1, ptfe: 2, feed: [V(x * 0.8, 1.3, -f + 0.75), V(u, 2.05, -f + 0.5), V(u * 0.6, 1.9, -f + 0.05)] }); }
  return { slots, leds };
}
// ── Porte-bobines de la XL : un moyeu par tête, sur les flancs ──────────────
const XLS = [[-1, 4.36, 0.3], [-1, 1.56, 0.3], [-1, 2.96, -1.55], [1, 4.36, 0.3], [1, 1.56, 0.3]];
function rackXL(t, g) {
  const top = Y0 + XL.H, hd = XL.D / 2, slots = [], leds = [], zd = -hd + 0.95;
  for (let i = 0; i < t.n; i++) {
    const [q, y, z] = XLS[i], c = V(q * 3.17, y, z), x = TX(i) + 0.12, led = glow(0xffffff, 2.5); leds.push(led); hub(g, M.black, q, c.x, c.y, c.z); box(g, M.black, 0.2, 0.5, 0.5, q * 2.72, y, z, 0.03); box(g, led, 0.02, 0.05, 0.05, q * 2.83, y + 0.18, z, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, back: true, dir: 1, ptfe: 2, tool: i, feed: [V(q * 2.95, 4.9, -2.7), V(q * 2.3, top - 0.1, -hd - 0.1), V(x, top + 0.8, -hd + 0.12), V(x, top + 2.3, -hd + 0.3), V(x, top + 2.68, -hd + 0.6), V(x, top + 2.2, -hd + 0.86)] });
  }
  return { slots, leds, tools: true };
}
PRUSA_AMS.mmu3.build = mmu3; PRUSA_AMS.mmu3c.build = mmu3c; PRUSA_AMS.rack_xl2.build = PRUSA_AMS.rack_xl5.build = rackXL;
