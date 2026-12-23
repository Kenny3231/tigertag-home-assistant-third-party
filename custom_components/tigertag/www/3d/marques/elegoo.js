// Elegoo : 5 imprimantes sur le même châssis et leur module Canvas. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glass, glow, box, rod, extr, cable, cut, FONT } from '../parts.js';
import { V, Y0, metal, paint, smoke, frame, shell, door, screen, coreXY, hub } from './base.js';

const SIZE = { W: 3.98, D: 4.04, H: 4.90, bed: 2.62 }, TOP = Y0 + SIZE.H;
// solo : vendue sans module, avec une bobine externe ; frame : cadre ajouré, sans porte ni flancs
export const ELEGOO = {
  cc:   { ...SIZE, name: 'Centauri Carbon', shell: 0x55575a, solo: true, ams: ['canvas'] },
  cc2:  { ...SIZE, name: 'Centauri Carbon 2', shell: 0x4c4e52, title: 'Centauri Carbon 2', ams: ['canvas2'] },
  cc2e: { ...SIZE, name: 'Centauri Carbon 2 emoji', shell: 0xdfe1e3, title: 'Centauri Carbon 2', emoji: true, ams: ['canvas2e'] },
  c2:   { ...SIZE, name: 'Centauri 2', shell: 0x5a5c5f, frame: true, solo: true, ams: ['canvas'] },
  c2c:  { ...SIZE, name: 'Centauri 2 Combo', shell: 0x5a5c5f, frame: true, ams: ['canvas'] },
};
// left : débord à gauche du centre, le reste de W est à droite ; hood : capot des Carbon 2
// vol : volumes occupés [x0, x1, z0, z1, bas, haut] ; 1 : bobines du flanc, 2 : boîtier et capot
const UNIT = { name: 'Canvas', kind: 'fixe', W: 5.0, left: 1.99, D: 4.8, H: 2.6, n: 4, vol: [[1.9, 3.01, -2.55, 2.55, 0.08, 4.25], [-1.99, 2.62, -1.95, 1.95, 4.0, 7.75]] };
export const ELEGOO_AMS = { canvas: { ...UNIT }, canvas2: { ...UNIT, hood: () => smoke(0.4) }, canvas2e: { ...UNIT, hood: () => glass(0xe6eef2, 0.16, 0.05) } };

// ── Marquages simplifiés (à revoir avant tout partage) ──────────────────────
const word = (c, str, x, y, size, color, align = 'left') => { c.fillStyle = color; c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); };
const loops = (c, x, y, r, color) => { c.strokeStyle = color; c.lineWidth = r * 0.42; for (const q of [-1, 1]) { c.beginPath(); c.arc(x + q * r * 0.94, y, r, 0, 7); c.stroke(); } };
const path = (c, pts, color, lw) => { c.strokeStyle = color; c.lineWidth = lw; c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.stroke(); };
const HEAD = light => ({ w: 0.58, h: 0.98, d: 0.5, y: 0.02, r: 0.08, mat: light ? paint(0xe2e4e6) : metal(0x9a9da1, 0.55, 0.42), draw: (c, w, h) => {
  c.fillStyle = light ? '#c9cccf' : '#55585c'; c.beginPath(); c.roundRect(w * 0.12, h * 0.14, w * 0.76, h * 0.72, w * 0.36); c.fill(); loops(c, w / 2, h * 0.31, w * 0.075, light ? '#4a4d51' : '#f2f4f5');
  c.fillStyle = '#1b1c1e'; c.beginPath(); c.arc(w / 2, h * 0.6, w * 0.27, 0, 7); c.fill(); c.fillStyle = '#4b4e52'; c.beginPath(); c.arc(w / 2, h * 0.6, w * 0.1, 0, 7); c.fill();
} });

function centauri(t, g) {
  const { W, D } = t, f = 0.14, H = SIZE.H, top = TOP, hd = D / 2, hw = W / 2, light = t.emoji, mat = metal(t.shell, light ? 0.15 : 0.55, 0.42), ink = light ? '#1f2123' : '#e4e7e9';
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, M.rubber, 0.3, f, 0.3, x * (hw - 0.3), f / 2, z * (hd - 0.3), 0.03);
  const dw = 3.4, dh = 3.73, dy = 2.67; let lid = null;
  if (t.frame) {
    const ring = { w: W, h: H, r: 0.08, n: 1, hole: [W - 0.5, H - 1.1, 0.04, 0, 0.1], y: f + H / 2, depth: 0.3, bevel: 0.16 }, dark = metal(0x2f3134, 0.4, 0.5);
    frame(g, mat, { ...ring, z: hd - 0.3 }); frame(g, mat, { ...ring, z: -hd + 0.3, back: true });
    for (const q of [-1, 1]) { const x = q * (hw - 0.14); box(g, mat, 0.28, 0.42, D - 0.5, x, top - 0.21, 0, 0.03); box(g, mat, 0.28, 0.6, D - 0.5, x, f + 0.3, 0, 0.03); }
    box(g, mat, W - 0.4, 0.1, D - 0.4, 0, f + 0.12, 0, 0.01); box(g, M.black, 2.3, 3.3, 0.08, 0.45, 2.75, -hd + 0.36, 0.02); // fond partiel, comme sur la machine
    cut(g, 1.7, 3.1, hw - 0.1, 2.35, -0.85, (c, w, h) => { c.fillStyle = '#1c1d1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4d51'; for (let y = 6; y < h; y += 14) for (let x = 6; x < w; x += 34) c.fillRect(x, y, 26, 6); }, 160).rotation.y = Math.PI / 2;
    box(g, dark, 0.05, 3.16, 1.76, hw - 0.14, 2.35, -0.85, 0.01);
  } else {
    shell(g, { W, H, D, y0: f, r: 0.08, n: 1, bevel: 0.16, door: [dw - 0.06, dh - 0.06, 0.05, dy], mat });
    door(g, { w: dw, h: dh, r: 0.06, y: dy, z: hd + 0.004, rim: 0.12 }); box(g, light ? paint(0xf2f3f4) : M.black, 0.09, 0.8, 0.05, dw / 2 - 0.16, dy + 0.12, hd + 0.04, 0.02);
    cut(g, dw - 0.24, dh - 0.24, 0, dy, hd + 0.034, (c, w, h) => { // filets blancs et hachures sur la vitre
      const X = w * 0.985, a = '#eef1f2', lw = w * 0.006; path(c, [[w * 0.7, h * 0.985], [X, h * 0.985], [X, h * 0.66], [w * 0.955, h * 0.62], [w * 0.955, h * 0.36], [X, h * 0.32], [X, h * 0.08]], a, lw);
      c.fillStyle = a; for (let i = 0; i < 9; i++) { const y = h * (0.7 + i * 0.028); c.beginPath(); c.moveTo(w * 0.93, y + h * 0.018); c.lineTo(w * 0.965, y); c.lineTo(w * 0.965, y + h * 0.013); c.lineTo(w * 0.93, y + h * 0.031); c.fill(); }
      if (t.title) word(c, t.title, w * 0.97, h * 0.035, h * 0.034, a, 'right');
      if (light) { word(c, 'CREATE THE FUTURE', w * 0.4, h * 0.95, h * 0.03, a); for (const x of [0.27, 0.34]) { c.fillStyle = a; c.beginPath(); c.arc(w * x, h * 0.945, w * 0.03, 0, 7); c.fill(); } c.fillStyle = '#17181a'; for (const q of [-1, 1]) c.fillRect(w * (0.27 + q * 0.011) - w * 0.004, h * 0.932, w * 0.008, h * 0.012); c.fillRect(w * 0.258, h * 0.953, w * 0.024, h * 0.006); loops(c, w * 0.34, h * 0.945, w * 0.009, '#17181a'); }
    }, 260);
    lid = new THREE.Group(); g.add(lid); box(lid, smoke(0.62), W - 0.5, 0.04, D - 0.5, 0, top + 0.01, 0, 0.01); box(lid, M.black, 0.9, 0.09, 0.3, 0, top + 0.07, -hd + 0.7, 0.03);
    if (!t.title) cut(g, 1.9, 0.12, hw + 0.004, 2.7, -0.95, (c, w, h) => { path(c, [[0, h * 0.8], [w * 0.2, h * 0.8], [w * 0.24, h * 0.2], [w * 0.36, h * 0.2]], '#8b8f93', h * 0.08); word(c, 'CENTAURI CARBON', w * 0.4, h * 0.5, h * 0.7, '#8b8f93'); }, 260).rotation.set(0, Math.PI / 2, -Math.PI / 2, 'YXZ');
  }
  cut(g, light ? 1.4 : 0.8, 0.18, -hw + (light ? 0.95 : 0.65), top - 0.21, hd + 0.004, (c, w, h) => { word(c, 'ELEGOO', 2, h * 0.54, h * 0.92, ink); if (light) { word(c, '×', w * 0.56, h * 0.5, h * 0.6, ink, 'center'); c.strokeStyle = ink; c.lineWidth = h * 0.08; c.beginPath(); c.roundRect(w * 0.65, h * 0.08, w * 0.33, h * 0.84, h * 0.4); c.stroke(); word(c, 'emoji', w * 0.815, h * 0.48, h * 0.6, ink, 'center'); } }, 300);
  cut(g, 1.5, 0.16, -0.85, f + 0.32, hd + 0.004, (c, w, h) => { if (light) for (let i = 0; i < 10; i++) { c.fillStyle = ink; if (i < 6) c.fillRect(i * h * 0.36, (i % 2) * h * 0.4 + h * 0.1, h * 0.32, h * 0.36); else { c.beginPath(); const x = h * (0.2 + i * 0.42); c.moveTo(x, h * 0.9); c.lineTo(x + h * 0.3, h * 0.1); c.lineTo(x + h * 0.55, h * 0.1); c.lineTo(x + h * 0.25, h * 0.9); c.fill(); } } path(c, [[light ? w * 0.52 : 0, h * 0.5], [w * 0.62, h * 0.5], [w * 0.66, h * 0.25], [w * 0.98, h * 0.25]], light ? ink : '#a4a8ab', h * 0.07); }, 260);
  box(g, M.black, 0.16, 0.07, 0.02, 0.05, f + 0.33, hd + 0.004, 0.005); // prise USB
  const wall = light ? paint(0xc4c8cb) : M.inner;
  const o = coreXY(g, { ...t, y0: f, head: HEAD(light), drop: 0.82, rail: metal(0x55585c, 0.8, 0.3), back: t.frame ? null : wall, wall, shut: !t.frame, sheet: light ? paint(0xd9dcde, 0.5) : metal(0x26282a, 0.1, 0.75) });
  box(g, light ? paint(0xd2d5d7) : M.black, 0.62, 0.8, 0.45, 0.75, o.gy - 0.62, -hd + 0.66, 0.08); // goulotte de purge
  o.screen = screen(g, { x: 0.95, y: f + 0.4, z: hd + 0.22, tilt: -0.32, k: 1.0, mat: light ? paint(0xe9ebec) : M.gloss }); o.lid = lid; return o;
}
for (const t of Object.values(ELEGOO)) t.build = centauri;

// ── Canvas ──────────────────────────────────────────────────────────────────
function canvas(t, g) { // quatre bobines sur le flanc droit, boîtier RFID au bord du dessus, tubes en arche jusqu'à la tête
  const slots = [], leds = [], top = TOP, cx = t.hood ? 2.26 : 1.88, cy = top + (t.hood ? 0.08 : 0.5), cz = t.hood ? -0.5 : -0.2, face = cx + 0.34;
  if (!t.hood) box(g, M.black, 0.6, 0.1, 1.7, cx - 0.14, top + 0.03, cz, 0.02); else box(g, M.black, 0.3, 0.7, 1.5, 2.06, top - 0.3, cz, 0.03);
  box(g, M.black, 0.62, 0.9, 1.72, cx, cy, cz, 0.08); box(g, M.gloss, 0.06, 0.5, 1.66, face - 0.02, cy + 0.18, cz, 0.02); box(g, metal(0x4b4e52, 0.3, 0.6), 0.1, 0.15, 1.74, face - 0.02, cy - 0.14, cz, 0.03);
  cut(g, 1.5, 0.44, face + 0.013, cy + 0.18, cz, (c, w, h) => { c.save(); c.translate(w * 0.09, h * 0.5); c.rotate(-Math.PI / 2); word(c, 'ELEGOO', 0, -h * 0.1, h * 0.21, '#eef1f2', 'center'); word(c, 'CANVAS', 0, h * 0.12, h * 0.16, '#eef1f2', 'center'); c.restore(); word(c, '((  RFID  ))', w * 0.58, h * 0.5, h * 0.17, '#eef1f2', 'center'); for (const x of [0.2, 0.96]) for (const y of [0.06, 0.94]) path(c, [[w * x, h * (y < 0.5 ? 0.24 : 0.76)], [w * x, h * y], [w * (x < 0.5 ? x + 0.06 : x - 0.06), h * y]], '#eef1f2', h * 0.025); }, 300).rotation.y = Math.PI / 2;
  const bar = metal(0x2b2d30, 0.3, 0.5); for (const q of [-1, 1]) box(g, bar, 0.08, 3.2, 0.24, 2.02, 2.15, q * 1.5, 0.02); // rails des porte-bobines
  [[1, 0], [1, 1], [-1, 1], [-1, 0]].forEach(([q, up], i) => { // devant bas, devant haut, derrière haut, derrière bas
    const c = V(2.5, up ? 3.2 : 1.1, q * 1.52), z = cz + (1.5 - i) * 0.4, led = glow(0xffffff, 2.5); leds.push(led); hub(g, M.black, 1, c.x, c.y, c.z); box(g, led, 0.02, 0.035, 0.05, face + 0.035, cy - 0.04, z, 0);
    // le filament monte entre les deux colonnes de bobines
    slots.push({ base: c, half: 0, rollers: 0, hub: true, back: q > 0, dir: q > 0 ? 1 : -1, ptfe: 3, feed: [V(cx + 0.24, cy - 0.45, z), V(cx + 0.05, cy + 0.46, z), V(cx - 0.3, top + 1.6, z * 0.7 - 0.1), V(1.1, top + 2.25, z * 0.3 - 0.12), V(0.55, top + 1.9, z * 0.15 - 0.1)] });
  });
  if (!t.hood) { cable(g, [[cx, cy + 0.1, cz - 0.84], [cx + 0.2, cy, -1.5], [2.06, top - 0.7, -1.86], [2.0, top - 1.6, -1.8]], 0.035); return { slots, leds, direct: true }; }
  // capot : tronc de pyramide, et joue inclinée au-dessus du boîtier
  const h = 2.5, m = box(g, t.hood(), 3.62, h, 3.6, 0, top + h / 2 + 0.01, 0, 0), p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.9); p.setZ(i, p.getZ(i) * 0.9); } m.geometry.computeVertexNormals();
  extr(g, t.hood(), new THREE.Shape([[1.83, 0.02], [2.5, 0.55], [2.42, 1.75], [1.68, h - 0.1]].map(a => new THREE.Vector2(...a))), 2.0, 0, top, cz - 1.0, 0);
  frame(g, t.hood === ELEGOO_AMS.canvas2e.hood ? paint(0xd6dadd) : M.black, { w: 3.72, h: 3.7, r: 0.06, hole: [3.5, 3.48, 0.05], depth: 0.05, z: 0, y: 0, bevel: 0.01 }).rotation.x = -Math.PI / 2; g.children.at(-1).position.set(0, top, 0);
  return { slots, leds, direct: true };
}
for (const t of Object.values(ELEGOO_AMS)) t.build = canvas;
