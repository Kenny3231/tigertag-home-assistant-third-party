// Anycubic : 5 imprimantes, leurs modules ACE et le porte-bobines haut de la Kobra X. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glass, glow, box, rod, side, cable, plate, cut, FONT } from '../parts.js';
import { V, Y0, metal, paint, smoke, shell, door, screen, coreXY, gantry } from './base.js';
import { tl } from '../i18n.js';

const ACE = ['ace', 'ace2'];
// cx : axe des colonnes du portique
export const ANYCUBIC = {
  k3c:  { name: 'Kobra 3 Combo', look: 'kobra3', label: 'KOBRA 3', W: 5.05, D: 4.53, H: 4.83, cx: 1.46, bed: 2.6, open: true, ams: ACE },
  k3v2: { name: 'Kobra 3 V2', look: 'kobra3', label: 'KOBRA 3 V2', W: 5.05, D: 4.53, H: 4.83, cx: 1.46, bed: 2.65, open: true, ams: ACE },
  k3m:  { name: 'Kobra 3 Max', look: 'kobra3', label: 'KOBRA 3 MAX', max: true, W: 7.06, D: 6.40, H: 7.53, cx: 2.18, bed: 4.3, open: true, ams: ACE },
  s1c:  { name: 'Kobra S1 Combo', look: 's1', W: 4.00, D: 4.10, H: 4.90, bed: 2.6, ams: ACE },
  kx:   { name: 'Kobra X', look: 'x', W: 4.55, D: 4.45, H: 4.61, cx: 1.6, bed: 2.67, open: true, ams: ['rack_kx', 'ace2'] },
};
export const ANYCUBIC_AMS = {
  ace:     { name: 'ACE Pro', kind: 'caisse', W: 3.66, D: 2.83, H: 2.35, n: 4, badge: 'PRO', tint: 0x35373a },
  ace2:    { name: 'ACE 2 Pro', kind: 'caisse', W: 3.68, D: 2.92, H: 2.37, n: 4, badge: '2', tint: 0x55585b },
  // vol : volumes occupés [x0, x1, z0, z1, bas, haut], comme solids() dans layout.js
  rack_kx: { name: tl('Porte-bobines haut'), kind: 'fixe', W: 4.55, D: 4.45, H: 2.19, n: 4, vol: [[-2.12, 2.12, -1.78, 0.36, 4.6, 6.8]] },
};

// ── Marquages simplifiés (à revoir avant tout partage) ──────────────────────
const word = (c, str, x, y, size, color, align = 'left') => { c.fillStyle = color; c.font = `700 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); };
const ORANGE = '#f07a22', orange = paint(0xf07a22), dark = () => metal(0x2f3135, 0.25, 0.5), alu = () => metal(0xc6c9cc, 0.6, 0.36), pale = () => paint(0xeceef0, 0.36), grey = () => paint(0xb4b7bb, 0.42);
const badge = (g, str, x, y, z, s = 0.15) => plate(g, s, s, x, y, z, (c, w, h) => { c.fillStyle = ORANGE; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = w * 0.05; c.strokeRect(w * 0.08, w * 0.08, w * 0.84, w * 0.84); word(c, str, w / 2, h * 0.55, h * 0.7, '#fff', 'center'); }, 400);

// ── Kobra 3, 3 V2 et 3 Max : base sombre, portique aluminium, gaine orange ──
function kobra3(t, g) {
  const { W, D, H, cx, max } = t, cz = -D * 0.17, hb = max ? 2.5 : 1.8, deck = max ? 1.5 : 1.26, len = max ? 6.0 : 4.24, front = D * 0.46, base = dark(), rail = alu(), cw = max ? 0.42 : 0.38;
  box(g, base, 2 * hb, 0.6, D * 0.72, 0, 0.44, D * 0.1, 0.09); box(g, M.black, 2 * hb - 0.3, 0.05, D * 0.66, 0, 0.75, D * 0.1, 0.02);
  for (const x of [-1, 1]) {
    box(g, rail, cw, H - 0.5, 0.42, x * cx, 0.4 + (H - 0.5) / 2, cz, 0.03); box(g, M.black, cw + 0.03, 0.24, 0.48, x * cx, H - 0.12, cz, 0.05);
    for (const z of [front - 0.35, cz - 0.1]) rod(g, M.rubber, max ? 0.18 : 0.11, 0.15, 'y', x * (hb - 0.32), 0.075, z);
    if (max) cable(g, [[x * cx, H - 0.45, cz - 0.2], [x * cx, 0.72, -D / 2 + 0.2]], 0.06, rail);
  }
  box(g, rail, 2 * cx - 0.3, 0.15, 0.2, 0, H - 0.17, cz, 0.02); badge(g, '3', -hb * 0.55, 0.5, front + 0.004);
  if (max) box(g, M.black, 3.4, 0.3, 0.3, 0, 0.92, front - 0.1, 0.05); else { box(g, M.black, 0.76, 0.3, 0.34, 0, 0.72, front - 0.02, 0.07); const k = rod(g, M.black, 0.14, 0.12, 'z', 0, 0.68, front + 0.19, 24); k.scale.z = 0.8; }
  const skin = metal(0x3b3d41, 0.3, 0.45);
  const o = gantry(g, { ...t, deck, beam: rail, len, bedMat: rail, sheet: metal(0x303236, 0.1, 0.75), cordMat: orange,
    head: { w: max ? 0.8 : 0.73, h: 1.0, d: 0.6, y: -0.03, r: 0.1, mat: skin, fan: max && [0.02, 0.19], draw: (c, w, h) => {
      if (max) return word(c, 'ANYCUBIC', w / 2, h * 0.1, w * 0.15, '#eef0f1', 'center');
      c.fillStyle = '#17181a'; c.beginPath(); c.roundRect(w * 0.12, h * 0.02, w * 0.76, h * 0.78, w * 0.06); c.fill(); c.fillStyle = '#222427'; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.27, 0, 7); c.fill(); word(c, 'ANYCUBIC', w / 2, h * 0.93, w * 0.15, '#eef0f1', 'center');
    }, extra: h => { box(h, skin, 0.2, 0.56, 0.24, 0, 0.72, 0.1, 0.03); box(h, orange, 0.09, 0.14, 0.09, -0.18, 0.54, 0, 0.02); } },
    ends(a, x) {
      box(a, rail, len - 0.66, 0.4, 0.06, 0, 0, 0.12, 0.01);
      cut(a, 1.75, 0.32, -x + 1.32, 0, 0.154, (c, w, h) => { const s = h * 0.26; c.fillStyle = '#fff'; c.fillRect(0, h * 0.06, w * 0.55, h * 0.05); word(c, 'ANYCUBIC', w * 0.02, h * 0.42, s, '#fff'); word(c, t.label, w * 0.14, h * 0.74, s, '#fff'); for (let i = 0; i < 3; i++) { const u = w * (0.56 + i * 0.11); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(u, h * 0.06); c.lineTo(u + w * 0.06, h * 0.06); c.lineTo(u + w * 0.14, h * 0.94); c.lineTo(u + w * 0.08, h * 0.94); c.fill(); } }, 300);
      for (const q of [-1, 1]) { box(a, M.black, 0.36, 0.42, 0.36, q * (x - 0.16), 0, 0, 0.04); box(a, M.black, 0.34, 0.86, 0.12, q * (cx + (max ? 0.05 : 0.2)), 0.04, -0.38, 0.06); }
      rod(a, M.black, 0.11, 0.12, 'x', x + 0.08, 0, 0, 20); box(a, M.black, 0.16, 0.24, 0.24, -x - 0.06, 0.02, 0.06, 0.03); box(a, M.black, 0.74, 0.07, 0.2, x - 0.42, -0.6, 0.1, 0.02); box(a, M.black, 0.22, 0.32, 0.3, x - 0.16, -0.46, 0, 0.04);
    },
    hose: (m, a) => [m.add(V(-0.28, 0.08, 0)), m.clone().add(V(-0.02, 0.62, 0)), V((m.x - len / 2) / 2, m.y + 1.05, a.z), V(-len / 2 - 0.02, a.y + 0.75, a.z), V(-len / 2 - 0.1, a.y, a.z + 0.08), V(-len / 2 - 0.02, a.y * 0.5, a.z + 0.1), V(-hb - 0.14, 0.62, cz + 0.45), V(-hb + 0.05, 0.42, cz + 0.6)] });
  // les tubes du module montent au bout gauche de la poutre, puis passent au-dessus de la tête
  const clip = V(-len / 2 - 0.06, 0, cz + 0.36), { pose, mouth } = o; o.inlet = [V(-W / 2 - 0.12, 1.7, cz - 0.5), clip]; o.arch = 0;
  o.pose = (x, z, k) => { pose(x, z, k); clip.y = deck + k + 0.78; }; o.mouth = () => mouth().add(V(0, 0.54, -0.1));
  o.screen = screen(g, { x: max ? 2.9 : 2.06, y: 0.78, z: D * 0.4, tilt: -0.35, k: 1, w: 0.88, h: 1.08 }); o.screen.position.y = 0.18;
  plate(o.screen.parent, 0.78, 0.98, 0, 0, 0.055, (c, w, h) => { // écran vertical : l'affichage de la démo en haut, des touches dessous
    c.fillStyle = '#0b0d0e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { c.fillStyle = i === 5 ? '#2f7f96' : '#4b4f54'; c.beginPath(); c.roundRect(w * (0.1 + (i % 3) * 0.28), h * (0.64 + (i > 2) * 0.13), w * 0.24, h * 0.09, w * 0.03); c.fill(); }
  }, 300); return o;
}

// ── Kobra S1 : caisson arrondi, façade vitrée, écran debout sur le dessus ───
function s1(t, g) {
  const { W, D, H } = t, f = 0.1, h = H + Y0 - f, top = f + h, hd = D / 2, mat = metal(0x8b8e93, 0.6, 0.4), dw = W - 0.46, dh = h - 0.46, dy = f + h / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.2, f, 'y', x * (W / 2 - 0.45), f / 2, z * (hd - 0.45));
  shell(g, { W, H: h, D, y0: f, r: 0.26, n: 8, bevel: 0.12, door: [dw - 0.06, dh - 0.06, 0.16, dy], mat }); box(g, mat, W - 0.6, 0.06, D - 0.4, 0, top - 0.03, 0, 0.02);
  door(g, { w: dw, h: dh, r: 0.18, y: dy, z: hd - 0.02, rim: 0.13, foot: 0.62, tint: 0.4 }); box(g, metal(0xd6d9db, 0.5, 0.3), 0.15, 0.56, 0.08, dw / 2 - 0.2, dy - 0.02, hd + 0.05, 0.05);
  cut(g, 1.6, 0.15, 0.05, f + 0.62, hd + 0.022, (c, w, q) => word(c, 'ANYCUBIC KOBRA S1', w / 2, q * 0.54, q * 0.86, '#f2f4f5', 'center'), 300);
  box(g, M.black, 0.5, 0.06, 0.24, 0.1, top + 0.03, hd - 0.45, 0.02); // caméra
  const o = coreXY(g, { ...t, H: h, y0: f, drop: 0.95, sheet: metal(0x303236, 0.1, 0.75), head: { w: 0.62, h: 0.94, d: 0.56, y: 0.02, r: 0.1, mat: metal(0x9b9ea2, 0.5, 0.4), fan: [0.1, 0.17], draw: (c, w, q) => { word(c, 'ANYCUBIC', w / 2, q * 0.76, w * 0.15, '#3a3c40', 'center'); c.fillStyle = ORANGE; c.fillRect(0, q * 0.95, w, q * 0.05); } } });
  box(g, M.inner, 0.6, 0.5, 0.36, -W / 2 + 0.75, o.gy - 0.7, -hd + 0.5, 0.05); // goulotte de purge
  box(g, mat, 0.5, 0.16, 0.24, 1.1, top + 0.07, hd - 0.42, 0.04); o.screen = screen(g, { x: 1.1, y: top + 0.5, z: hd - 0.4, tilt: -0.16, k: 0.94 }); o.seat = V(0, top + 0.01, -0.5); return o;
}

// ── Kobra X : portique blanc, boîtier lumière et caméra au bout de la poutre ─
function kobraX(t, g) {
  const { D, H, cx } = t, cz = -D * 0.17, white = pale(), trim = grey(), rail = alu(), len = 3.9;
  box(g, white, 3.2, 0.5, D * 0.74, 0, 0.45, D * 0.11, 0.2); box(g, M.inner, 2.86, 0.2, D * 0.66, 0, 0.12, D * 0.11, 0.05); box(g, trim, 0.2, 0.08, 0.02, 0, 0.4, D * 0.48 + 0.002, 0.03);
  for (const x of [-1, 1]) { box(g, white, 0.41, H - 0.5, 0.36, x * cx, 0.3 + (H - 0.5) / 2, cz, 0.03); box(g, rail, 0.03, H - 0.8, 0.2, x * (cx - 0.21), 0.35 + (H - 0.8) / 2, cz, 0); box(g, trim, 0.46, 0.33, 0.44, x * cx, H - 0.165, cz, 0.05); box(g, trim, 0.46, 0.34, 0.8, x * cx, 0.19, cz, 0.05); }
  box(g, rail, 2 * cx - 0.4, 0.16, 0.2, 0, H - 0.22, cz, 0.02);
  const o = gantry(g, { ...t, deck: 1.05, beam: white, len, bedMat: rail, sheet: metal(0x26282a, 0.1, 0.75), cordMat: white,
    head: { w: 0.62, h: 1.14, d: 0.54, y: 0.03, r: 0.07, mat: white, draw: (c, w, h) => { c.fillStyle = '#121315'; c.beginPath(); c.roundRect(w * 0.06, h * 0.02, w * 0.88, h * 0.56, w * 0.1); c.fill(); word(c, 'ACE GEN2', w / 2, h * 0.13, w * 0.16, '#f2f4f5', 'center'); c.fillStyle = '#f2f4f5'; c.fillRect(w * 0.36, h * 0.27, w * 0.05, h * 0.17); word(c, 'ANYCUBIC', w / 2, h * 0.87, w * 0.17, '#7b7e82', 'center'); }, extra: h => box(h, trim, 0.26, 0.16, 0.24, 0, 0.67, 0.1, 0.03) },
    ends(a, x) {
      box(a, trim, 0.34, 0.3, 0.34, -x + 0.12, 0, 0, 0.04); box(a, trim, 0.2, 0.36, 0.14, -x + 0.12, -0.3, 0.04, 0.03); box(a, trim, 0.62, 0.16, 0.22, -x + 0.32, -0.54, 0.14, 0.03); // bac de purge
      box(a, trim, 0.2, 0.24, 0.24, x + 0.0, 0, 0, 0.03); box(a, white, 0.5, 0.52, 0.42, x + 0.05, 0.02, 0.12, 0.08);
      cut(a, 0.4, 0.2, x + 0.05, 0.06, 0.334, (c, w, h) => { word(c, 'ANYCUBIC', w * 0.02, h * 0.36, h * 0.24, '#7b7e82'); word(c, 'KOBRA', w * 0.22, h * 0.64, h * 0.24, '#7b7e82'); word(c, 'X', w * 0.82, h * 0.5, h * 0.9, '#d8562a', 'center'); }, 500);
    },
    hose: (m, a) => [m.add(V(-0.3, 0, 0)), m.clone().add(V(0.02, 0.4, 0)), V(m.x + 0.6, m.y + 0.85, a.z), V(1.6, m.y + 0.65, a.z), V(len / 2 + 0.05, a.y + 0.7, a.z + 0.1), V(len / 2 + 0.05, a.y + 0.24, a.z + 0.1)] });
  // gaine noire du boîtier à la base ; elle suit la poutre
  const loom = cable(g, [[0, 0, 0], [0, 1, 0]], 0.06), { pose, mouth } = o; o.arch = 5.3;
  o.pose = (x, z, k) => { pose(x, z, k); const y = 1.05 + k + 0.6; loom.geometry.dispose(); loom.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(len / 2 + 0.1, y - 0.22, cz + 0.4), V(len / 2 + 0.16, y * 0.55, cz + 0.42), V(len / 2 + 0.12, 0.4, cz + 0.5), V(len / 2 - 0.15, 0.13, cz + 0.6), V(1.3, 0.13, cz + 0.6)], false, 'centripetal'), 40, 0.06, 8); };
  o.mouth = () => mouth().add(V(0, 0.15, -0.1)); o.screen = screen(g, { x: 1.76, y: 0.84, z: D * 0.42, tilt: -0.6, k: 0.76, mat: white }); return o;
}
const LOOKS = { kobra3, s1, x: kobraX };
for (const t of Object.values(ANYCUBIC)) t.build = LOOKS[t.look];

// ── ACE Pro et ACE 2 Pro : bac sombre, capot fumé à front cassé, loquet clair ─
function ace(t, g) {
  const { W, D, H, n } = t, f = D / 2, yl = 1.06, tub = metal(t.tint, 0.1, 0.6), slots = [], leds = [], two = t.badge === '2';
  const pan = [[-f + 0.12, 0.06], [f - 0.14, 0.06], [f, 0.26], [f, yl - 0.1], [f - 0.1, yl], [-f, yl], [-f, 0.2]]; for (const q of [-1, 1]) side(g, tub, pan, 0.12, q * (W / 2 - 0.06), 0.02);
  side(g, tub, [[f - 0.26, 0.06], [f - 0.14, 0.06], [f, 0.26], [f, yl - 0.1], [f - 0.1, yl], [f - 0.26, yl]], W - 0.1, 0, 0.01); box(g, tub, W - 0.1, yl - 0.08, 0.12, 0, yl / 2 + 0.04, -f + 0.07, 0.02); box(g, M.inner, W - 0.2, 0.08, D - 0.4, 0, 0.12, 0, 0);
  box(g, M.black, W - 0.24, 0.1, 0.34, 0, yl - 0.02, f - 0.34, 0.02); for (const z of [-1, 1]) box(g, M.rubber, W - 0.7, 0.07, 0.2, 0, 0.035, z * (f - 0.45), 0.02);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.86, led = glow(0xffffff, 2.5); leds.push(led); box(g, led, 0.04, 0.02, 0.08, x, yl + 0.035, f - 0.24, 0); box(g, two ? orange : M.black, 0.2, 0.14, 0.12, x, yl + 0.08, f - 0.42, 0.03);
    for (const o of [-0.55, 0.55]) rod(g, M.rubber, 0.09, 0.66, 'x', x, 0.28, o - 0.12);
    slots.push({ base: V(x, 0.28, -0.12), half: 0.55, rollers: 0.09, dir: 1, ptfe: 5, feed: [V(x, yl + 0.02, f - 0.42), V(x, 0.45, f - 0.4), V(x * 0.7 + 0.27, 0.18, 0.4), V(0.9, 0.4, -f - 0.02)] });
  }
  const top = new THREE.Group(); top.position.set(0, yl, -f + 0.06); g.add(top); // charnière en bas du dos
  const L = D - 0.12, h = H - yl, arc = k => [[k, 0], [k, h - 0.14 - k * 0.4], [0.12 + k * 0.4, h - k], [L - 0.62, h - k], [L - 0.48, h - 0.06 - k], [L - 0.05 - k, 0.34], [L - k, 0.22], [L - k, 0]], a0 = arc(0);
  side(top, smoke(two ? 0.3 : 0.42), [...a0, ...arc(0.045).reverse()], W - 0.1, 0, 0); for (const q of [-1, 1]) side(top, glass(0x30343a, 0.26, 0.05), a0, 0.04, q * (W / 2 - 0.06), 0);
  for (const q of [0.05, L - 0.03]) box(top, M.black, W - 0.08, 0.05, 0.06, 0, 0.02, q, 0.01);
  box(top, metal(0xc4c7ca, 0.5, 0.3), 0.56, 0.17, 0.08, 0, -0.06, L + 0.08, 0.07);
  cut(g, 0.95, 0.12, W / 2 - 0.68, yl - 0.3, f + 0.012, (c, w, q) => { word(c, 'ANYCUBIC ACE', 2, q * 0.54, q * 0.78, '#e6e9eb'); const s = w * 0.22; c.fillStyle = ORANGE; c.fillRect(w * 0.74, q * 0.06, two ? q * 0.88 : s, q * 0.88); word(c, t.badge, w * 0.74 + (two ? q * 0.44 : s / 2), q * 0.55, q * 0.7, '#fff', 'center'); }, 400);
  return { slots, leds, pivot: { obj: top, axis: 'x', open: -1.15 } };
}
// ── Kobra X : deux potences sur le portique, deux bobines chacune ───────────
function rackX(t, g) { // la bobine pend sur la barre : son axe est un peu plus bas
  const { D, H, cx } = ANYCUBIC.kx, cz = -D * 0.17, white = pale(), trim = grey(), slots = [], leds = [], y = 5.8, bar = 6.68, z = cz + 0.86;
  for (const q of [-1, 1]) {
    const x = q * 1.23; box(g, trim, 0.19, y - H + 0.5, 0.3, x, (y + H - 0.3) / 2, cz, 0.03); box(g, trim, 0.32, 0.3, 0.42, x, H - 0.2, cz, 0.04); box(g, M.inner, 0.07, 0.5, 0.31, x, 5.2, cz, 0.03);
    rod(g, white, 0.11, 1.66, 'x', x, y, cz); for (const e of [-1, 1]) rod(g, white, 0.17, 0.03, 'x', x + e * 0.83, y, cz);
    cable(g, [[x, y, cz], [x, y + 0.45, cz + 0.4], [x, bar, z]], 0.05, trim); rod(g, trim, 0.05, 1.0, 'x', x, bar, z);
  }
  [-1.72, -0.75, 0.75, 1.72].forEach((x, i) => {
    const led = glow(0xffffff, 2.5); leds.push(led); rod(g, M.black, 0.065, 0.12, 'y', x, bar + 0.02, z, 20); box(g, led, 0.05, 0.03, 0.02, x - Math.sign(x) * 0.12, bar, z + 0.05, 0);
    slots.push({ base: V(x, y - 0.13, cz), half: 0, rollers: 0, hub: true, dir: -1, ptfe: 3, feed: [V(x, bar - 0.12, z), V(x, bar + 0.08, z), V(x * 0.86, bar + 0.02, z + 0.3)] });
  });
  return { slots, leds, direct: true };
}
Object.assign(ANYCUBIC_AMS.ace, { build: ace }); Object.assign(ANYCUBIC_AMS.ace2, { build: ace }); Object.assign(ANYCUBIC_AMS.rack_kx, { build: rackX });
