// FlashForge : 5 imprimantes, le module IFS de l'AD5X et les porte-bobines des Creator 5. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glass, glow, box, rod, cable, cut, FONT } from '../parts.js';
import { V, Y0, metal, paint, frame, shell, door, screen, coreXY, hub } from './base.js';
import { tl } from '../i18n.js';

const A5 = { W: 3.63, D: 3.76, H: 4.13, bed: 2.3 }, C5 = { W: 4.11, D: 4.41, H: 4.60, bed: 2.7, tools: 4 };
// solo : vendue sans module, avec une bobine externe ; rise : ce qui dépasse au-dessus de H (capot de la Creator 5 Pro)
export const FLASHFORGE = {
  ad5x: { ...A5, name: 'AD5X', look: 'cage', label: 'AD5X', ams: ['ifs'] },
  ad5m: { ...A5, name: 'Adventurer 5M', look: 'cage', label: 'Adventurer 5M', solo: true, ams: [] },
  ad5mp: { name: 'Adventurer 5M Pro', look: 'pro', W: 3.80, D: 4.00, H: 4.53, bed: 2.3, solo: true, ams: [] },
  cr5:  { ...C5, name: 'Creator 5', look: 'creator', ams: ['rack_c5'] },
  cr5p: { ...C5, name: 'Creator 5 Pro', look: 'creator', pro: true, rise: 2.5, ams: ['rack_c5'] },
};
// left : débord à gauche du centre ; vol : volumes occupés [x0, x1, z0, z1, bas, haut], comme solids() dans layout.js
export const FLASHFORGE_AMS = {
  ifs:     { name: 'IFS', kind: 'fixe', W: 4.6, left: 1.815, D: 5.1, H: 1.5, n: 4, vol: [[1.8, 2.8, -2.57, 2.57, 0.22, 4.76], [-0.6, 2.4, -1, 1, 4.2, 5.75]] },
  rack_c5: { name: tl('Porte-bobines latéral'), kind: 'fixe', W: 5.13, left: 2.055, D: 4.41, H: 2.5, n: 4, vol: [[2.05, 3.08, -2.2, 2.2, 0.24, 4.6], [-1.3, 2.3, -2, 0.4, 4.6, 7.2]] },
};

// ── Marquages simplifiés (à revoir avant tout partage) ──────────────────────
const word = (c, str, x, y, size, color, align = 'left', w = 700) => { c.fillStyle = color; c.font = `${w} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); };
const brand = (g, w, x, y, z, color = '#d9dcdf') => cut(g, w, w * 0.138, x, y, z, (c, W, h) => { // losange fendu, puis le nom
  c.fillStyle = color; c.beginPath(); [[0.5, 0.02], [0.98, 0.5], [0.5, 0.98], [0.02, 0.5]].forEach(q => c.lineTo(q[0] * h, q[1] * h)); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); [[0.36, 0.72], [0.52, 0.28], [0.74, 0.28], [0.7, 0.4], [0.58, 0.4], [0.54, 0.5], [0.66, 0.5], [0.62, 0.6], [0.5, 0.6], [0.46, 0.72]].forEach(q => c.lineTo(q[0] * h, q[1] * h)); c.fill(); c.globalCompositeOperation = 'source-over';
  word(c, 'FLASHFORGE', h * 1.12, h * 0.54, h * 0.98, color, 'left', 800);
}, 300);
const feet = (g, W, D, f) => { for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.13, f, 'y', x * (W / 2 - 0.36), f / 2, z * (D / 2 - 0.36)); };

// châssis ouvert devant et dessus ; flanks : flancs pleins, sinon à jour
function cage(g, mat, { W, D, H, f, post, band, low, flanks }) {
  const hd = D / 2, top = f + H, ring = { w: W, h: H, r: 0.1, n: 8, hole: [W - 2 * post, H - band - low, 0.05, 0, (low - band) / 2], y: f + H / 2, depth: 0.32, bevel: 0.06 };
  frame(g, mat, { ...ring, z: hd - 0.32 }); frame(g, mat, { ...ring, z: -hd + 0.32, back: true });
  for (const q of [-1, 1]) {
    if (flanks) { box(g, mat, 0.12, H - 0.1, D - 0.5, q * (W / 2 - 0.06), f + H / 2, 0, 0.02); continue; }
    box(g, mat, 0.2, 0.42, D - 0.5, q * (W / 2 - 0.1), top - 0.21, 0, 0.02); box(g, mat, 0.2, low + 0.08, D - 0.5, q * (W / 2 - 0.1), f + low / 2 + 0.04, 0, 0.02);
  }
}
const HEAD = () => ({ w: 0.56, h: 0.86, d: 0.52, y: 0.05, r: 0.08, mat: metal(0xa9acb0, 0.5, 0.4), fan: [0.2, 0.17], draw: (c, w, h) => { c.fillStyle = '#d9b62c'; c.beginPath(); c.roundRect(w * 0.22, h * 0.6, w * 0.56, h * 0.1, 3); c.fill(); c.fillStyle = '#25272a'; for (let i = 0; i < 3; i++) { const x = w * (0.33 + i * 0.17); c.beginPath(); c.moveTo(x - h * 0.03, h * 0.685); c.lineTo(x, h * 0.62); c.lineTo(x + h * 0.03, h * 0.685); c.fill(); } } });

// ── AD5X et Adventurer 5M : même cage noire, écran posé sur le bord ─────────
function ad5(t, g) {
  const { W, D } = t, f = 0.1, H = t.H + Y0 - f, top = f + H, hd = D / 2, mat = metal(0x2b2d30, 0.45, 0.45);
  feet(g, W, D, f); cage(g, mat, { W, D, H, f, post: 0.34, band: 0.42, low: 0.4 });
  const o = coreXY(g, { ...t, H, y0: f, drop: 0.86, shut: false, label: null, head: HEAD() });
  for (const x of [-0.24, 0.24]) rod(g, M.steel, 0.045, H - 1.3, 'y', x, f + H / 2 - 0.2, -hd + 0.42); // les trois guides du fond
  for (const y of [1.25, 2.75]) cut(g, 0.5, 0.9, 1.05, y, -hd + 0.225, (c, w, h) => { c.fillStyle = '#4a4d51'; for (let a = 5; a < h; a += 12) for (let b = 5; b < w; b += 12) c.fillRect(b, a, 6, 6); }, 160); // grilles
  cut(g, 1.2, 0.2, -W / 2 + 1.12, top - 0.2, hd + 0.004, (c, w, h) => word(c, t.label, 2, h * 0.54, h * (t.label.length > 5 ? 0.68 : 0.92), '#e6e8ea'), 300);
  brand(g, 1.4, 0, f + 0.2, hd + 0.004); box(g, M.black, 0.5, 0.36, 0.26, 0.78, top + 0.02, hd - 0.02, 0.04);
  o.screen = screen(g, { x: 0.78, y: top + 0.05, z: hd + 0.14, tilt: -0.16, k: 1.04, mat: M.black });
  if (!t.ams.length) cable(g, [[0.1, top - 0.5, -0.1], [0.15, top + 0.8, -0.35], [0.6, top + 1.0, -1.0], [0.75, top - 0.2, -hd + 0.2]], 0.045, paint(0xd8dadc)); // tube blanc de la 5M
  return o;
}
// ── Adventurer 5M Pro : caisson arrondi, bandeau penché, porte jusqu'en bas ─
function pro(t, g) {
  const { W, D } = t, f = 0.08, H = t.H + Y0 - f, top = f + H, hd = D / 2, mat = metal(0x2a2c31, 0.5, 0.4), band = 0.95, dw = W - 0.36, dh = H - band - 0.24, dy = f + 0.16 + dh / 2;
  feet(g, W, D, f); shell(g, { W, H, D, y0: f, r: 0.26, n: 8, bevel: 0.12, door: [dw - 0.06, dh - 0.06, 0.12, dy], mat }); box(g, mat, W - 0.6, 0.06, D - 0.4, 0, top - 0.03, 0, 0.02);
  const face = new THREE.Group(); face.position.set(0, top - band / 2 - 0.05, hd - 0.01); face.rotation.x = -0.07; g.add(face);
  box(face, metal(0x3a3d43, 0.6, 0.32), W - 0.3, band - 0.12, 0.1, 0, 0, 0, 0.05); box(g, metal(0xc8cbce, 0.8, 0.25), dw, 0.035, 0.05, 0, dy + dh / 2 + 0.035, hd + 0.02, 0.01);
  cut(face, 1.2, 0.18, -W / 2 + 1.0, 0.14, 0.054, (c, w, h) => word(c, 'Adventurer 5M Pro', 2, h * 0.54, h * 0.72, '#e6e8ea'), 300);
  o_ring(face, W / 2 - 0.42, 0.16);
  door(g, { w: dw, h: dh, r: 0.14, y: dy, z: hd + 0.004, rim: 0.12, foot: 0.52, tint: 0.4 }); brand(g, 1.35, 0, f + 0.44, hd + 0.045);
  const o = coreXY(g, { ...t, H, y0: f, drop: 1.15, head: HEAD() }); o.screen = screen(face, { x: 0.62, y: 0.06, z: 0.03, k: 0.8 }); return o;
}
const o_ring = (p, x, y) => { rod(p, M.gloss, 0.09, 0.03, 'z', x, y, 0.055); box(p, M.black, 0.16, 0.07, 0.03, x, y - 0.32, 0.05, 0.01); }; // bouton et prise USB

// ── Creator 5 et 5 Pro : quatre têtes garées au fond ; la Pro a une porte et un haut capot vitré ──
function creator(t, g) {
  const { W, D, pro: closed } = t, f = 0.12, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = metal(0x85888d, 0.55, 0.42), post = 0.36, band = 0.55, low = 0.42, dw = W - 2 * post, dh = H - band - low, dy = f + low + dh / 2;
  feet(g, W, D, f); cage(g, mat, { W, D, H, f, post, band, low, flanks: true });
  if (closed) { door(g, { w: dw + 0.06, h: dh + 0.06, r: 0.06, y: dy, z: hd + 0.004, rim: 0.08, tint: 0.36 }); box(g, metal(0xd6d9db, 0.5, 0.3), 0.16, 0.66, 0.08, dw / 2 - 0.22, dy - 0.05, hd + 0.07, 0.06); }
  const o = coreXY(g, { ...t, H, y0: f, drop: 1.2, shut: closed, back: closed ? M.inner : null, wall: closed ? M.inner : metal(0x6d7075, 0.3, 0.55), label: (c, w, h) => { c.fillStyle = '#d4d7da'; c.fillRect(0, 0, w, h); word(c, 'BUILD VOLUME  256×256×256 mm', w * 0.5, h * 0.56, h * 0.42, '#3a3d41', 'center'); },
    head: { w: 0.62, h: 0.86, d: 0.54, y: 0.05, r: 0.05, mat: metal(0xb1b4b8, 0.55, 0.38), draw: (c, w, h) => { word(c, 'FLASHFORGE', w * 0.5, h * 0.5, w * 0.13, '#4a4d51', 'center'); c.fillStyle = '#5b5e62'; c.fillRect(w * 0.1, h * 0.84, w * 0.8, h * 0.02); } } });
  if (!closed) box(g, M.black, W - 1.0, 0.9, 0.06, 0, top - 0.7, -hd + 0.36, 0.02); // le bas du dos est à jour
  box(g, M.black, 2.7, 0.3, 0.4, 0, o.gy + 0.62, -hd + 0.5, 0.05);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.62, y = o.gy + 0.05, z = -hd + 0.9, d = new THREE.Group(); d.position.set(x, y, z); g.add(d); box(d, M.black, 0.36, 0.66, 0.36, 0, 0.12, 0, 0.05); box(d, M.copper, 0.1, 0.14, 0.1, 0, -0.26, 0, 0.02); o.docks.push({ obj: d, at: V(x, y + 0.45, z) }); }
  cut(g, 1.3, 0.24, -hw + 1.0, top - 0.28, hd + 0.004, (c, w, h) => { word(c, 'Creator', 2, h * 0.56, h * 0.74, '#f0f2f3', 'left', 500); word(c, '5', w * 0.545, h * 0.54, h * 0.92, '#f0f2f3', 'left', 800); if (closed) word(c, 'Pro', w * 0.68, h * 0.56, h * 0.74, '#f0f2f3', 'left', 500); }, 300);
  brand(g, 1.5, 0, f + 0.2, hd + 0.004, '#f0f2f3'); box(g, M.black, 0.5, 0.36, 0.26, 1.0, top + 0.02, hd - 0.02, 0.04);
  if (closed) { // capot : une boîte de verre fumé, quatre montants et un cadre
    const h = t.rise - 0.04, y = top + h / 2; box(g, glass(0x3a3d46, 0.3, 0.05), W - 0.14, h, D - 0.14, 0, y, 0, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, M.black, 0.09, h, 0.09, x * (hw - 0.07), y, z * (hd - 0.07), 0.02);
    const edge = frame(g, M.black, { w: W - 0.06, h: D - 0.06, r: 0.04, hole: [W - 0.2, D - 0.2, 0.02], depth: 0.05, z: 0, y: 0, bevel: 0.01 }); edge.rotation.x = -Math.PI / 2; edge.position.set(0, top + h - 0.03, 0);
  }
  o.screen = screen(g, { x: 1.0, y: top + 0.06, z: hd + 0.16, tilt: -0.2, k: 0.98, mat: M.black }); return o;
}
const LOOKS = { cage: ad5, pro, creator };
for (const t of Object.values(FLASHFORGE)) t.build = LOOKS[t.look];

// ── IFS : quatre bobines sur le flanc droit, boîtier clair au milieu, tubes en arche jusqu'à la tête ──
function ifs(t, g) {
  const hw = A5.W / 2, bx = hw + 0.42, slots = [], leds = [], grey = paint(0xcdcfd2, 0.45), z0 = 1.55;
  box(g, grey, 0.56, 0.84, 1.24, bx, 4.31, 0, 0.08); box(g, M.black, 0.4, 0.5, 0.5, hw + 0.1, 3.8, 0, 0.04);
  for (const z of [-1, 1]) box(g, M.black, 0.08, 2.9, 0.3, hw + 0.03, 2.34, z * z0, 0.02);
  [[1, 1], [1, 0], [-1, 0], [-1, 1]].forEach(([q, up], i) => {
    const c = V(hw + 0.55, up ? 3.44 : 1.24, q * z0), z = (1.5 - i) * 0.2, led = glow(0xffffff, 2.5); leds.push(led);
    hub(g, M.black, 1, c.x, c.y, c.z); box(g, led, 0.02, 0.05, 0.05, bx + 0.285, 4.55, z, 0); rod(g, M.black, 0.06, 0.1, 'y', bx, 4.76, z, 16);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, back: q > 0, dir: q, ptfe: 3, feed: [V(bx, 3.88, z), V(bx, 4.8, z), V(bx - 0.4, 5.45, z * 0.8), V(0.8, 5.62, z * 0.6 - 0.1)] });
  });
  return { slots, leds, direct: true };
}
// ── Creator 5 : quatre moyeux sur le flanc droit, tubes en boucle au-dessus de la machine ──
function rackC5(t, g) {
  const hw = C5.W / 2, top = Y0 + C5.H, slots = [], leds = [];
  box(g, M.black, 1.9, 0.14, 0.3, 0.85, top + 0.07, -1.72, 0.04);
  [[1, 1], [1, 0], [-1, 0], [-1, 1]].forEach(([q, up], i) => {
    const c = V(hw + 0.55, up ? 3.36 : 1.25, q * 1.16), x = (i - 1.5) * 0.62, u = 0.85 + (1.5 - i) * -0.45, led = glow(0xffffff, 2.5); leds.push(led);
    hub(g, M.black, 1, c.x, c.y, c.z); rod(g, M.black, 0.32, 0.12, 'x', hw + 0.06, c.y, c.z); box(g, led, 0.05, 0.03, 0.02, u, top + 0.1, -1.56, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, back: q > 0, dir: q, ptfe: 2, tool: i, feed: [V(hw + 0.14, 4.5, q * 0.08 - 0.4), V(u, top + 0.2, -1.72), V(u, top + 1.7, -1.6), V((u + x) / 2, top + 2.3, -1.25), V(x, top + 1.5, -1.25)] });
  });
  return { slots, leds, tools: true };
}
FLASHFORGE_AMS.ifs.build = ifs; FLASHFORGE_AMS.rack_c5.build = rackC5;
