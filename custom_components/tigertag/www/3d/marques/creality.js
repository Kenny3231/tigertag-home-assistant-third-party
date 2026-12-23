// Creality : 13 imprimantes et leurs modules CFS. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glass, glow, box, rod, extr, plate, side, cable, cut, text, FONT } from '../parts.js';
import { V, Y0, metal, paint, smoke, turn, frame, shell, door, screen, coreXY, gantry, hub } from './base.js';

const CFS = ['cfs'], KIT = ['cfsc'];
// look : famille de forme ; cx : axe des colonnes d'un portique ; cote : module posé à côté et non dessus ; bed : côté du plateau
export const CREALITY = {
  k1:     { name: 'K1', look: 'k1', W: 3.55, D: 3.55, H: 4.82, bed: 2.35, shell: 0x9b9d9e, lid: true, cote: true, ams: KIT },
  k1c:    { name: 'K1C', look: 'k1', W: 3.55, D: 3.55, H: 4.82, bed: 2.35, shell: 0x989ca6, lid: true, cone: true, label: 'K1C', volume: '220x220x250', cote: true, ams: KIT },
  k1max:  { name: 'K1 Max', look: 'k1', W: 4.35, D: 4.62, H: 5.26, bed: 3.15, shell: 0x8f939e, knob: true, cote: true, ams: KIT },
  k1se:   { name: 'K1 SE', look: 'se', W: 3.55, D: 3.55, H: 4.82, bed: 2.35, shell: 0xb0b3b5, label: 'K1 SE', volume: '220x220x250', cote: true, ams: KIT },
  k2:     { name: 'K2', look: 'k2', W: 4.04, D: 4.36, H: 5.45, bed: 2.7, shell: 0x7d8085, label: 'K2', volume: '260x260x260', ams: CFS },
  k2pro:  { name: 'K2 Pro', look: 'k2', W: 4.45, D: 4.77, H: 5.73, bed: 3.1, shell: 0x7d8085, label: 'K2 PRO', volume: '300x300x300', ams: CFS },
  k2plus: { name: 'K2 Plus', look: 'plus', W: 4.95, D: 5.15, H: 6.40, bed: 3.6, shell: 0x6f727c, label: 'K2 PLUS', volume: '350x350x350', ams: CFS },
  k2se:   { name: 'K2 SE', look: 'se', W: 3.55, D: 3.55, H: 4.82, bed: 2.3, shell: 0x3a3c3f, label: 'K2 SE', volume: '220x215x245', cote: true, ams: CFS },
  k3:     { name: 'K3', look: 'k3', W: 4.20, D: 4.82, H: 5.36, bed: 2.7, tools: 4, label: 'K3', volume: '260x260x260', ams: ['nano_k3'] },
  hi:     { name: 'Hi', look: 'hi', W: 4.09, D: 3.92, H: 4.77, bed: 2.7, open: true, ams: CFS },
  e3v4:   { name: 'Ender-3 V4', look: 'ender', W: 3.96, D: 3.59, H: 4.56, bed: 2.35, open: true, cx: 1.62, ams: CFS },
  i7:     { name: 'SparkX i7', look: 'spark', W: 4.70, D: 4.23, H: 4.56, bed: 2.65, open: true, ams: ['cfslite'] },
  i8:     { name: 'SparkX i8', look: 'spark', W: 4.67, D: 4.23, H: 4.56, bed: 2.65, open: true, duo: true, ams: ['nano_i8'] },
};
// vol (modules fixés) : volumes occupés [x0, x1, z0, z1, bas, haut], comme solids() dans layout.js
export const CREALITY_AMS = {
  cfs:     { name: 'CFS', kind: 'caisse', W: 3.79, D: 3.14, H: 2.76, n: 4, badge: 'CFS' },
  cfsc:    { name: 'CFS-C', kind: 'caisse', W: 3.79, D: 3.14, H: 2.76, n: 4, badge: 'CFS-C' },
  cfslite: { name: 'CFS Lite', kind: 'lite', W: 3.62, D: 2.27, H: 3.64, n: 4 },
  nano_k3: { name: 'CFS Nano', kind: 'fixe', on: 'k3', W: 5.76, D: 4.82, H: 1.4, n: 4, vol: [[-3.04, -2.1, -1.32, 0.72, 0.55, 4.9], [2.1, 3.04, -1.32, 0.72, 0.55, 4.9], [-2.1, 2.1, -2.75, 0, 5.3, 6.9]] },
  nano_i8: { name: 'CFS Nano', kind: 'fixe', on: 'i8', W: 4.67, D: 4.23, H: 1.4, n: 4, vol: [[-2.42, 2.42, -2.7, 0, 0.18, 4.6]] },
};

// ── Marquages simplifiés (à revoir avant tout partage) ──────────────────────
const arrow = (c, x, y, s, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.82, y + s * 0.8); c.lineTo(x + s * 0.34, y + s * 0.8); c.lineTo(x, y - s * 0.02); c.lineTo(x - s * 0.34, y + s * 0.8); c.lineTo(x - s * 0.82, y + s * 0.8); c.fill(); };
const word = (c, str, x, y, size, color, align = 'center') => { c.fillStyle = color; c.font = `700 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); };
const tag = t => (c, w, h) => { c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h); word(c, t.label || t.name, h * 0.5, h * 0.54, h * 0.62, '#d8dbdd', 'left'); if (t.volume) word(c, `BUILD VOLUME ${t.volume}`, w - h * 0.4, h * 0.56, h * 0.32, '#9da2a6', 'right'); };
const vents = (c, x, y, w, h, n) => { c.fillStyle = '#26282b'; for (let i = 0; i < n; i++) c.fillRect(x - w / 2 + i * w / (n - 0.45), y, w / n * 0.55, h); };

const silver = () => metal(0xa9acb0, 0.7, 0.36), white = () => paint(0xeef0f1, 0.36);
const HEADS = {
  k1: () => ({ w: 0.64, h: 1.02, d: 0.62, y: 0.04, r: 0.16, mat: metal(0x74777b, 0.6, 0.4), fan: [0.0, 0.18], draw: (c, w, h) => word(c, 'CREALITY', w / 2, h * 0.1, w * 0.17, '#e3e6e8') }),
  k2: () => ({ w: 0.52, h: 1.08, d: 0.5, y: 0.12, r: 0.12, mat: silver(), draw: (c, w, h) => { arrow(c, w / 2, h * 0.15, w * 0.15, '#f4f6f7'); word(c, 'CREALITY', w / 2, h * 0.31, w * 0.14, '#f4f6f7'); vents(c, w / 2, h * 0.45, w * 0.7, h * 0.22, 8); c.fillStyle = '#101113'; c.beginPath(); c.arc(w / 2, h, w * 0.24, Math.PI, 0); c.fill(); } }),
  k3: () => ({ w: 0.8, h: 0.76, d: 0.6, y: -0.06, r: 0.14, mat: paint(0xb9bcc0, 0.38), fan: [-0.04, 0.17] }),
  hi: () => ({ w: 0.6, h: 1.14, d: 0.55, y: 0.06, r: 0.16, mat: silver(), fan: [-0.04, 0.17], draw: (c, w, h) => { c.fillStyle = '#121315'; c.beginPath(); c.arc(w * 0.62, h * 0.13, w * 0.17, 0, 7); c.fill(); arrow(c, w * 0.62, h * 0.12, w * 0.1, '#5fd13a'); word(c, 'CREALITY', w / 2, h * 0.35, w * 0.17, '#f4f6f7'); vents(c, w / 2, h * 0.86, w * 0.7, h * 0.1, 7); } }),
  ender: () => ({ w: 0.56, h: 1.16, d: 0.5, y: 0.06, r: 0.16, mat: white(), draw: (c, w, h) => { c.fillStyle = '#121315'; c.beginPath(); c.arc(w / 2, h * 0.3, w * 0.2, 0, 7); c.fill(); arrow(c, w / 2, h * 0.29, w * 0.12, '#5fd13a'); word(c, 'CREALITY', w / 2, h * 0.74, w * 0.15, '#8b8f93'); } }),
  spark: duo => ({ w: 0.5, h: duo ? 0.92 : 1.0, d: 0.46, y: -0.02, r: 0.08, mat: white(), draw: (c, w, h) => { c.fillStyle = '#17181a'; c.beginPath(); c.roundRect(w * 0.27, h * 0.16, w * 0.46, w * 0.46, w * 0.12); c.fill(); arrow(c, w / 2, h * 0.16 + w * 0.23, w * 0.15, '#5fd13a'); word(c, 'SPARKX', w / 2, h * 0.76, w * 0.2, '#6d7175'); },
    extra: g => { // haut : simple raccord blanc (i7), ou bloc gris à quatre entrées avec caméra (i8)
      const dark = paint(0x44474b, 0.45);
      if (!duo) { box(g, white(), 0.3, 0.3, 0.3, 0, 0.6, 0.1, 0.06); return; }
      box(g, dark, 0.62, 1.0, 0.34, 0.06, 0.12, -0.2, 0.06); box(g, M.black, 0.42, 0.34, 0.4, 0, 0.6, 0.12, 0.08); for (const x of [-0.08, 0.09]) rod(g, M.gloss, x < 0 ? 0.09 : 0.05, 0.03, 'z', x, 0.62, 0.33);
    } }),
};

// ── Fermées et cadres ouverts en CoreXY ─────────────────────────────────────
function feet(g, t, f) { for (const x of [-1, 1]) for (const z of [-1, 1]) { const m = rod(g, M.rubber, 0.2, f, 'y', x * (t.W / 2 - 0.42), f / 2, z * (t.D / 2 - 0.42)); if (t.cone || t.look === 'se') { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.6); p.setZ(i, p.getZ(i) * 0.6); } m.geometry.computeVertexNormals(); } } }

function k1(t, g) { // cadre métal à coins coupés, vitres sombres tout autour, écran penché en bas à droite
  const { W, D } = t, f = t.cone ? 0.3 : 0.14, lid = t.lid ? 0.36 : 0.02, H = t.H + Y0 - f - lid, top = f + H, hd = D / 2, hw = W / 2, mat = metal(t.shell);
  feet(g, t, f); shell(g, { W, H, D, y0: f, r: 0.26, n: 1, bevel: 0.1, door: [W - 0.3, H - 0.34, 0.08, f + H / 2], mat });
  door(g, { w: W - 0.28, h: H - 0.32, r: 0.08, y: f + H / 2, z: hd - 0.035, rim: 0.06, foot: 0.34 });
  for (const q of [-1, 1]) box(g, M.gloss, 0.03, H - 0.5, D - 0.62, q * (hw + 0.002), f + H / 2, -0.03, 0.012);
  const grip = rod(g, metal(0xb9bcc1, 0.7, 0.3), 0.12, 0.06, 'z', hw - 0.32, f + H * 0.6, hd + 0.02); grip.scale.y = 2;
  box(g, M.alu, 0.14, 0.05, 0.02, -hw + 0.55, f + 0.3, hd + 0.004, 0); cut(g, 1.0, 0.16, 0, top - 0.055, hd - 0.045, text('CREALITY', 46, '#eef1f2')).rotation.x = -Math.PI / 4;
  // dessus : capot fumé en tronc de pyramide, ou vitre plate et bouton
  if (t.lid) { const m = box(g, smoke(0.62), W - 0.3, lid, D - 0.3, 0, top + lid / 2, 0, 0), p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.88); p.setZ(i, p.getZ(i) * 0.88); } m.geometry.computeVertexNormals(); frame(g, M.gloss, { w: W - 0.24, h: D - 0.24, r: 0.2, n: 1, hole: [W - 0.6, D - 0.6, 0.1], depth: 0.04, z: 0, y: 0, bevel: 0.01 }).rotation.x = -Math.PI / 2; g.children.at(-1).position.set(0, top, 0); }
  else { box(g, smoke(0.72), W - 0.36, 0.03, D - 0.36, 0, top + 0.005, 0, 0.01); rod(g, mat, 0.16, 0.12, 'y', 0, top + 0.08, 0.3); rod(g, mat, 0.21, 0.05, 'y', 0, top + 0.15, 0.3); }
  const o = coreXY(g, { ...t, H, y0: f, head: HEADS.k1(), drop: 0.72, label: t.label && tag(t) });
  o.screen = screen(g, { x: hw - 0.92, y: f + 0.5, z: hd + 0.2, tilt: -0.3, k: 1.12, mat: metal(0x9a9da2, 0.7, 0.35) });
  if (t.lid) o.seat.y = top + lid; o.top = Y0 + t.H; return o;
}

function k2(t, g) { // coque arrondie, façade claire, flancs noirs, écran dépassant en haut à droite
  const plus = t.look === 'plus', { W, D } = t, f = plus ? 0.24 : 0.14, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = metal(t.shell), front = metal(plus ? 0xc9ccd2 : 0xc6c9cd, 0.6, 0.38), hi = plus ? 0.6 : 0.5, lo = plus ? 0.56 : 0.28, dw = W - (plus ? 0.38 : 0.36), dh = H - hi - lo, dy = f + lo + dh / 2;
  feet(g, t, f); shell(g, { W, H, D, y0: f, r: plus ? 0.26 : 0.36, n: plus ? 1 : 8, bevel: plus ? 0.14 : 0.16, door: [dw - 0.06, dh - 0.06, 0.12, dy], mat });
  frame(g, front, { w: W - (plus ? 0.3 : 0.34), h: H - 0.32, r: plus ? 0.1 : 0.26, n: plus ? 1 : 8, hole: [dw - 0.04, dh - 0.04, 0.14, 0, dy - f - H / 2], depth: 0.02, z: hd - 0.012, y: f + H / 2, bevel: 0.008 });
  door(g, { w: dw, h: dh, r: 0.14, y: dy, z: hd + 0.004, rim: 0.13 });
  box(g, front, 0.15, 0.95, 0.1, dw / 2 - 0.04, dy - 0.1, hd + 0.08, 0.05);
  if (!plus) for (const q of [-1, 1]) box(g, M.gloss, 0.03, H - 0.7, D - 0.85, q * (hw + 0.002), f + H / 2 - 0.02, -0.08, 0.012);
  else for (const q of [-1, 1]) cut(g, 1.3, 3.0, q * (hw + 0.006), f + H * 0.46, 0.1, (c, w, h) => { const l = s => { c.beginPath(); c.moveTo(w / 2, h * 0.02 + s * 3); c.lineTo(w * 0.98 - s, h * 0.98 - s); c.lineTo(w / 2, h * 0.76 - s * 1.2); c.lineTo(w * 0.02 + s, h * 0.98 - s); c.closePath(); }; c.lineWidth = w * 0.05; c.strokeStyle = '#b9bcc4'; l(w * 0.06); c.stroke(); c.fillStyle = '#565962'; l(w * 0.2); c.fill(); }, 200).rotation.y = q * Math.PI / 2;
  cut(g, 0.86, 0.2, -hw + 0.68, top - hi * 0.52, hd + 0.014, (c, w, h) => word(c, 'CREALITY', 4, h * 0.5, h * 0.72, plus ? '#fafbfc' : '#ffffff', 'left'), 300);
  cut(g, 0.5, 0.13, -hw + 0.5, top - hi * 0.52 - 0.17, hd + 0.014, (c, w, h) => { c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, h * 0.5 + t.label.length * h * 0.56, h); word(c, t.label, h * 0.2, h * 0.55, h * 0.84, '#6c7076', 'left'); }, 300);
  box(g, smoke(0.72), W - 0.6, 0.03, D - 0.6, 0, top + 0.005, -0.05, 0.01);
  const o = coreXY(g, { ...t, H, y0: f, head: HEADS.k2(), drop: hi + 0.75, label: tag(t) });
  box(g, M.inner, 0.62, 0.7, 0.4, hw - 1.1, o.gy - 0.75, -hd + 0.42, 0.04); // goulotte de purge
  o.screen = screen(g, { x: hw - 0.8, y: top + 0.02, z: hd - 0.02, tilt: -0.3, k: 0.94, mat: mat }); return o;
}

function se(t, g) { // cadre ajouré : ni porte, ni flancs, ni capot
  const { W, D } = t, f = 0.28, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = metal(t.shell, 0.65), dark = metal(0x2b2d30, 0.4, 0.5), ring = { w: W, h: H, r: 0.26, n: 1, y: f + H / 2, bevel: 0.08 };
  feet(g, t, f); frame(g, mat, { ...ring, hole: [W - 0.44, H - 0.78, 0.05, 0, 0.17], depth: 0.24, z: hd - 0.24 }); frame(g, mat, { ...ring, hole: [W - 0.6, H - 0.6, 0.05], depth: 0.2, z: -hd + 0.2, back: true });
  box(g, M.black, W - 0.5, 0.36, 0.05, 0, f + 0.32, hd - 0.01, 0.01); box(g, M.black, W - 0.4, 0.08, D - 0.4, 0, f + 0.14, 0, 0.01);
  for (const q of [-1, 1]) { // longerons haut et bas, traverse à mi-hauteur, équerres
    const x = q * (hw - 0.13); box(g, dark, 0.24, 0.24, D - 0.5, x, top - 0.13, 0, 0.05); box(g, mat, 0.2, 0.2, D - 0.5, x, f + 0.12, 0, 0.03); box(g, dark, 0.08, 0.3, D - 0.4, x, f + H * 0.62, 0, 0.01);
    for (const e of [-1, 1]) extr(g, dark, new THREE.Shape([[0, 0], [-0.55 * e, 0], [0, -0.75]].map(a => new THREE.Vector2(...a))), 0.04, x - 0.02, top - 0.22, e * (hd - 0.22), 0).rotation.y = -Math.PI / 2;
    rod(g, M.steel, 0.045, H - 0.9, 'y', q * (hw - 0.3), f + H / 2, hd - 0.42);
  }
  cut(g, 1.15, 0.18, 0, top - 0.045, hd - 0.035, text('CREALITY', 50, '#f0f2f3')).rotation.x = -Math.PI / 4;
  const o = coreXY(g, { ...t, H, y0: f, head: HEADS.k1(), drop: 0.62, back: M.black, label: tag(t), shut: false });
  plate(g, 0.62, 0.72, -0.35, f + H * 0.66, -hd + 0.222, (c, w, h) => { c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9ecee'; const r = w * 0.1; for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { const x = w * 0.14 + i * r * 1.8 + (j % 2) * r * 0.9, y = h * 0.13 + j * r * 1.56; if (x > w * 0.9) continue; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + r * 0.86 * Math.sin(k * Math.PI / 3), y + r * 0.86 * Math.cos(k * Math.PI / 3)); c.fill(); } }, 300);
  cable(g, [[0.2, top - 0.35, -0.2], [0.3, top + 0.75, -0.5], [0.8, top + 0.8, -1.1], [1.15, top + 0.05, -hd + 0.2]], 0.045);
  o.screen = screen(g, { x: hw - 0.85, y: f + 0.42, z: hd + 0.2, tilt: -0.3, k: 1.05, mat: t.shell === 0x3a3c3f ? M.gloss : mat });
  const [i0] = o.inlet; o.inlet = [i0, V(1.5, top - 0.4, -hd - 0.4), V(1.1, top + 0.6, -hd + 0.1)]; o.arch = top + 0.85; return o;
}

function k3(t, g) { // coque blanche arrondie, dessus ouvert, quatre buses en attente au fond
  const { W, D } = t, f = 0.12, H = t.H + Y0 - f, top = f + H, hd = D / 2, hw = W / 2, mat = white(), hi = 0.98, lo = 0.3, dw = 3.4, dh = H - hi - lo, dy = f + lo + dh / 2, warm = metal(0xb9bcc0, 0.6, 0.4);
  feet(g, t, f); shell(g, { W, H, D, y0: f, r: 0.36, n: 8, bevel: 0.12, door: [dw - 0.06, dh - 0.06, 0.1, dy], mat, open: 0.5 });
  door(g, { w: dw, h: dh, r: 0.1, y: dy, z: hd + 0.004, rim: 0.12 }); box(g, M.black, 0.16, 0.98, 0.1, dw / 2 - 0.04, dy - 0.05, hd + 0.07, 0.05);
  cut(g, 1.5, 0.24, -hw + 1.12, top - 0.42, hd + 0.006, (c, w, h) => { word(c, 'CREALITY', 2, h * 0.54, h * 0.86, '#74787d', 'left'); c.fillStyle = '#74787d'; c.fillRect(w * 0.74, h * 0.14, w * 0.2, h * 0.76); word(c, 'K3', w * 0.84, h * 0.56, h * 0.66, '#eef0f1'); }, 200);
  const o = coreXY(g, { ...t, H, y0: f, head: HEADS.k3(), drop: 1.35, label: (c, w, h) => { c.fillStyle = '#d4d7da'; c.fillRect(0, 0, w, h); word(c, 'K3', h * 0.5, h * 0.54, h * 0.7, '#3a3d41', 'left'); word(c, t.volume, w - h * 0.4, h * 0.56, h * 0.36, '#6c7075', 'right'); } });
  box(g, M.inner, 2.6, 0.5, 0.5, 0, o.gy + 0.42, -hd + 0.5, 0.05);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.56, y = o.gy + 0.05, z = -hd + 0.95, d = new THREE.Group(); d.position.set(x, y, z); g.add(d); box(d, warm, 0.3, 0.46, 0.3, 0, 0.1, 0, 0.05); box(d, M.copper, 0.1, 0.14, 0.1, 0, -0.2, 0, 0.02); o.docks.push({ obj: d, at: V(x, y + 0.34, z) }); }
  cable(g, [[0.35, top - 0.5, -0.6], [0.45, top + 0.9, -0.7], [1.1, top + 0.95, -1.0], [1.35, top - 0.1, -1.5]], 0.045);
  o.screen = screen(g, { x: 1.1, y: top - 0.46, z: hd - 0.02, k: 0.82 }); o.seat = V(0, 0, 0); return o;
}

// ── Portiques ouverts ───────────────────────────────────────────────────────
function hi(t, g) {
  const { W, D, H } = t, cz = -D * 0.17, cx = 1.45, alu = metal(0x9b9ea6, 0.6, 0.4), base = metal(0x5d6067, 0.5, 0.45);
  box(g, base, 2.85, 0.5, D * 0.8, 0, 0.36, D * 0.09, 0.06); box(g, M.black, 2.6, 0.06, D * 0.72, 0, 0.62, D * 0.09, 0.02);
  for (const x of [-1, 1]) { box(g, base, 0.5, 0.52, 0.85, x * cx, 0.34, cz, 0.05); box(g, alu, 0.38, H - 0.6, 0.42, x * cx, 0.5 + (H - 0.7) / 2, cz, 0.04); box(g, M.black, 0.05, H - 1.0, 0.14, x * cx, 0.7 + (H - 1.0) / 2, cz + 0.2, 0.01); for (const z of [-1, 1]) rod(g, M.rubber, 0.13, 0.12, 'y', x * 1.15, 0.06, z > 0 ? D * 0.42 : cz); }
  extr(g, M.black, new THREE.Shape(turn(3.32, 0.19, 0.09)), 0.4, 0, H - 0.1, cz - 0.2, 0.012);
  plate(g, 0.62, 0.17, -0.95, 0.36, D * 0.49 + 0.004, (c, w, h) => { c.fillStyle = '#5d6067'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f0f2f3'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); word(c, 'CREALITY Hi', w / 2, h * 0.54, h * 0.6, '#f0f2f3'); }, 300);
  const o = gantry(g, { ...t, deck: 1.13, head: HEADS.hi(), beam: alu, len: 3.5, bedMat: paint(0x36383c, 0.5),
    ends(a, x) { box(a, M.black, 0.34, 0.62, 0.42, x - 0.1, -0.02, -0.04, 0.04); box(a, M.black, 0.3, 0.62, 0.4, -x + 0.02, 0.0, -0.04, 0.04); box(a, M.black, 0.1, 0.62, 0.12, -x - 0.08, -0.42, 0.1, 0.03); box(a, M.black, 0.6, 0.14, 0.14, -x + 0.2, -0.7, 0.16, 0.03); rod(a, M.gloss, 0.05, 0.04, 'z', -x + 0.4, -0.7, 0.24); },
    hose: (m, a) => [m, m.clone().add(V(0.12, 0.85, 0)), V(1.1, m.y + 0.95, a.z), V(1.62, m.y + 0.1, a.z - 0.05), V(1.66, a.y + 0.28, a.z - 0.05)] });
  o.screen = screen(g, { x: 1.6, y: 0.72, z: D * 0.42, tilt: -0.55, k: 0.68 }); return o;
}
function ender(t, g) {
  const { D, H, cx: col } = t, cz = -D * 0.17, pale = white(), pipe = metal(0xc3c6c9, 0.75, 0.3), grey = metal(0x63666e, 0.4, 0.45);
  box(g, pale, 3.46, 0.42, D * 0.74, 0, 0.46, D * 0.06, 0.18); box(g, M.black, 3.2, 0.24, D * 0.68, 0, 0.24, D * 0.06, 0.1); rod(g, pale, 0.2, 0.36, 'x', 1.78, 0.42, D * 0.2);
  for (const x of [-1, 1]) { box(g, pipe, 0.18, H - 1.0, 0.16, x * col, 0.35 + (H - 1.0) / 2, cz + 0.06, 0.03); box(g, M.black, 0.04, H - 1.1, 0.02, x * col, 0.35 + (H - 1.0) / 2, cz + 0.145, 0); for (const z of [-0.3, 0.38]) rod(g, M.rubber, 0.13, 0.14, 'y', x * 1.25, 0.07, z * D); }
  cable(g, [[-col, 0.4, cz - 0.1], [-col, H - 0.55, cz - 0.1], [-col + 0.16, H - 0.14, cz - 0.1], [-col + 0.55, H - 0.06, cz - 0.1], [col - 0.55, H - 0.06, cz - 0.1], [col - 0.16, H - 0.14, cz - 0.1], [col, H - 0.55, cz - 0.1], [col, 0.4, cz - 0.1]], 0.06, pipe);
  cut(g, 0.9, 0.2, -1.0, 0.47, D * 0.43 + 0.006, (c, w, h) => { arrow(c, h * 0.5, h * 0.48, h * 0.42, '#8b8f94'); word(c, 'CREALITY', h * 1.15, h * 0.54, h * 0.62, '#8b8f94', 'left'); }, 300);
  const o = gantry(g, { ...t, deck: 0.98, head: HEADS.ender(), beam: metal(0xa3a6aa, 0.6, 0.4), len: 3.3, bedMat: paint(0xd9dbdd),
    ends(a, x) { box(a, grey, 0.36, 1.02, 0.36, x - 0.02, -0.06, -0.02, 0.05); box(a, M.black, 0.36, 0.3, 0.3, x - 0.34, -0.08, -0.12, 0.05); plate(a, 0.3, 0.1, x - 0.02, 0.24, 0.163, (c, w, h) => { c.fillStyle = '#e8eaec'; c.fillRect(0, 0, w, h); word(c, 'Ender-3 V4', w / 2, h * 0.56, h * 0.7, '#55585f'); }, 400); box(a, grey, 0.22, 0.62, 0.32, -x + 0.02, -0.04, -0.02, 0.04); box(a, M.black, 0.46, 0.17, 0.16, -x + 0.18, -0.46, 0.12, 0.03); rod(a, M.gloss, 0.05, 0.04, 'z', -x + 0.3, -0.46, 0.21); },
    hose: (m, a) => [m, m.clone().add(V(0.1, 0.55, 0)), V((m.x + 1.3) / 2 + 0.1, m.y + 0.8, a.z), V(1.24, m.y + 0.25, a.z - 0.08), V(1.3, a.y + 0.1, a.z - 0.1)] });
  o.screen = screen(g, { x: 1.6, y: 0.82, z: D * 0.42, tilt: -0.5, k: 0.68, mat: pale, h: 0.78 }); return o;
}
function spark(t, g) { // i7 et i8 : même châssis blanc à liseré arc-en-ciel
  const { D, H, W } = t, cz = -D * 0.17, cx = 1.45, pale = white(), alu = metal(0xc3c6c8, 0.65, 0.38), grey = metal(0x5e616b, 0.35, 0.5);
  box(g, pale, 3.05, 0.42, D * 0.7, 0, 0.36, D * 0.14, 0.14); box(g, pale, 2.6, 0.3, D * 0.56, 0, 0.66, D * 0.12, 0.08); box(g, grey, 3.1, 0.2, 0.6, 0, 0.24, cz, 0.05);
  plate(g, 2.1, 0.05, 0, 0.225, D * 0.49 + 0.006, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, 0);['#8a3cff', '#2f7bff', '#21c7d9', '#43d65a', '#f3d03a', '#ff8a2b', '#ff4a4a'].forEach((k, i) => q.addColorStop(i / 6, k)); c.fillStyle = q; c.fillRect(0, 0, w, h); }, 200, { glow: 0.8 });
  for (const x of [-1, 1]) { box(g, alu, 0.38, H - 0.4, 0.3, x * cx, 0.2 + (H - 0.4) / 2, cz + 0.06, 0.03); box(g, grey, 0.36, H - 0.3, 0.2, x * cx, 0.15 + (H - 0.3) / 2, cz - 0.17, 0.03); box(g, grey, 0.46, 0.3, 0.7, x * cx, 0.21, cz, 0.05); box(g, grey, 0.42, 0.24, 0.52, x * (cx + 0.01), H - 0.12, cz - 0.02, 0.09); for (const z of [-1, 1]) rod(g, M.rubber, 0.12, 0.12, 'y', x * 1.2, 0.06, z > 0 ? D * 0.4 : cz); }
  box(g, alu, 2.6, 0.17, 0.4, 0, H - 0.09, cz, 0.03);
  const o = gantry(g, { ...t, deck: 1.17, head: HEADS.spark(t.duo), beam: alu, len: 3.9, bedMat: pale,
    ends(a, x) { box(a, pale, 0.42, 0.27, 0.36, x + 0.04, 0, 0, 0.06); box(a, M.black, 0.42, 0.13, 0.16, x - 0.38, -0.5, 0.1, 0.03); box(a, M.black, 0.12, 0.42, 0.12, x - 0.22, -0.3, 0.02, 0.02); box(a, pale, 0.48, 0.74, 0.44, -x - 0.1, -0.12, 0, 0.07); if (!t.duo) box(a, pale, 0.3, 0.3, 0.3, -x + 0.24, 0.2, 0, 0.06);
      cut(a, 0.4, 0.34, -x - 0.1, -0.02, 0.226, (c, w, h) => { word(c, t.duo ? 'i8' : 'i7', w / 2, h * 0.32, h * 0.6, '#6d7177'); word(c, 'SPARKX', w / 2, h * 0.8, h * 0.24, '#6d7177'); }, 400); },
    hose: (m, a) => [m, m.clone().add(V(-0.08, 0.6, 0)), V((m.x - 2.05) / 2, m.y + 1.0, a.z), V(-2.05, m.y + 0.35, a.z), V(-2.08, a.y - 0.2, a.z - 0.24), V(-2.1, (a.y + 0.3) / 2, a.z - 0.2), V(-2.2, 0.16, a.z - 0.1), V(-1.62, 0.16, cz)] });
  o.screen = screen(g, { x: 1.78, y: 0.72, z: D * 0.4, tilt: -0.55, k: 0.72, mat: pale, h: 0.74 }); return o;
}
const LOOKS = { k1, k2, plus: k2, se, k3, hi, ender, spark };
for (const t of Object.values(CREALITY)) t.build = LOOKS[t.look];

// ── CFS ─────────────────────────────────────────────────────────────────────
function cfs(t, g) { // bac à flancs montants vers l'arrière, tiroir noir et afficheur devant, couvercle bombé
  const { W, D, H, n, badge } = t, f = D / 2, tub = metal(0x7a7d84, 0.6, 0.42), slots = [], leds = [], yl = 0.98, yb = 1.66, zf = f - 0.1, zb = -f + 0.1;
  for (const q of [-1, 1]) side(g, tub, [[zb, 0.06], [f - 0.25, 0.06], [f - 0.04, 0.24], [f - 0.02, yl], [zf - 0.12, yl + 0.02], [zb, yb]], 0.12, q * (W / 2 - 0.06), 0.02);
  box(g, tub, W - 0.1, 0.1, D - 0.3, 0, 0.1, -0.03, 0.04); box(g, tub, W - 0.1, yb - 0.1, 0.12, 0, yb / 2 + 0.04, zb + 0.06, 0.03);
  box(g, M.black, W - 0.24, yl - 0.1, 0.16, 0, yl / 2 + 0.06, f - 0.1, 0.05); box(g, M.gloss, W - 0.5, yl - 0.4, 0.04, 0, yl / 2 - 0.02, f, 0.02); box(g, M.black, W - 0.26, 0.05, 0.4, 0, yl - 0.02, f - 0.26, 0.02);
  plate(g, 0.62, 0.3, 0.08, yl / 2, f + 0.022, (c, w, h) => { c.fillStyle = '#060708'; c.fillRect(0, 0, w, h); word(c, '25', w * 0.36, h * 0.28, h * 0.42, '#eef3f4'); word(c, '20', w * 0.36, h * 0.74, h * 0.42, '#eef3f4'); word(c, '1', w * 0.84, h * 0.5, h * 0.42, '#eef3f4'); c.fillStyle = '#5fd13a'; c.fillRect(w * 0.1, h * 0.18, w * 0.04, h * 0.2); c.fillRect(w * 0.1, h * 0.64, w * 0.04, h * 0.2); }, 400, { glow: 1.2 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.86, led = glow(0xffffff, 2.5); leds.push(led); box(g, led, 0.05, 0.03, 0.02, x, yl - 0.1, f - 0.01, 0);
    for (const o of [-0.55, 0.55]) rod(g, M.rubber, 0.09, 0.66, 'x', x, 0.62, o - 0.1); rod(g, M.black, 0.07, 0.16, 'y', x, yl + 0.1, f - 0.34); rod(g, M.black, 0.1, 0.05, 'y', x, yl + 0.18, f - 0.34);
    slots.push({ base: V(x, 0.62, -0.1), half: 0.55, rollers: 0.09, dir: 1, ptfe: 5, feed: [V(x, yl + 0.22, f - 0.34), V(x, yl - 0.4, f - 0.3), V(x * 0.7 + 0.27, 0.22, 0.4), V(0.9, 0.6, -f - 0.02)] });
  }
  const top = new THREE.Group(); top.position.set(0, yb, zb); g.add(top); // charnière en haut du dos
  const L = zf - zb, drop = yb - yl, rise = H - yb, arc = k => Array.from({ length: 33 }, (_, i) => { const a = Math.PI * i / 32, c = Math.cos(a), s = Math.sin(a), z = L / 2 - Math.sign(c) * Math.abs(c) ** 0.72 * (L / 2 - k); return [z, -drop * z / L + s ** 0.62 * (rise + drop * z / L * 0.9 - k)]; });
  const a0 = arc(0), a1 = arc(0.05), skin = (from, to, mat) => side(top, mat, [...a0.slice(from, to), ...a1.slice(from, to).reverse()], W - 0.22, 0, 0);
  skin(0, 19, smoke(0.62)); skin(18, 33, glass(0xcfd6da, 0.1, 0.05)); // arrière du capot plus sombre, devant clair
  for (const q of [-1, 1]) side(top, glass(0xaeb6bb, 0.14, 0.05), a0, 0.04, q * (W / 2 - 0.1), 0);
  cut(top, 1.3, 0.17, 0, -drop + 0.2, L + 0.012, (c, w, h) => { word(c, 'CREALITY', w * 0.33, h * 0.52, h * 0.74, '#ffffff'); c.fillStyle = '#ffffff'; c.fillRect(w * 0.66, h * 0.08, w * 0.32, h * 0.84); word(c, badge, w * 0.82, h * 0.55, h * (badge.length > 3 ? 0.6 : 0.74), '#26282b'); }, 300);
  return { slots, leds, pivot: { obj: top, axis: 'x', open: -1.0 } };
}
function lite(t, g) { // boîte blanche debout, porte fumée, quatre entraîneurs inclinés dessus
  const { W, D, H, n } = t, f = D / 2, h = 3.02, pale = white(), slots = [], leds = [], dw = W - 0.3, dh = h - 0.62, dy = 0.1 + 0.18 + dh / 2;
  frame(g, pale, { w: W, h, r: 0.3, hole: [dw - 0.06, dh - 0.06, 0.16, 0, dy - 0.08 - h / 2], depth: D - 0.08, z: -f + 0.04, y: 0.08 + h / 2, bevel: 0.1 }); box(g, M.inner, dw, dh, 0.04, 0, dy, -f + 0.12, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.12, 0.1, 'y', x * (W / 2 - 0.4), 0.05, z * (f - 0.35));
  const top = new THREE.Group(); top.position.set(0, 0.2, f - 0.02); g.add(top);
  door(top, { w: dw, h: dh, r: 0.18, y: dy - 0.2, z: 0.02, rim: 0.12, tint: 0.34 }); box(top, pale, 0.52, 0.17, 0.06, 0, dy - 0.2 + dh / 2 - 0.1, 0.06, 0.05);
  cut(top, 0.8, 0.17, -W / 2 + 0.76, 0.24, 0.06, (c, w, hh) => { word(c, 'CFS', 2, hh * 0.54, hh * 0.9, '#eef1f2', 'left'); c.fillStyle = '#eef1f2'; c.fillRect(w * 0.48, hh * 0.12, w * 0.34, hh * 0.78); word(c, 'lite', w * 0.65, hh * 0.52, hh * 0.68, '#26282b'); }, 300);
  box(g, M.black, W - 0.55, 0.12, D - 0.7, 0, h + 0.12, -0.05, 0.05);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.82, led = glow(0xffffff, 2.5); leds.push(led); box(g, led, 0.06, 0.03, 0.02, x, h + 0.12, f - 0.4, 0);
    side(g, M.black, [[-0.3, h + 0.14], [0.26, h + 0.14], [0.2, h + 0.3], [-0.06, H], [-0.24, H]], 0.3, x, 0.03);
    for (const o of [-0.55, 0.55]) rod(g, M.rubber, 0.09, 0.6, 'x', x, 0.36, o - 0.03);
    slots.push({ base: V(x, 0.36, -0.03), half: 0.55, rollers: 0.09, dir: 1, ptfe: 4, feed: [V(x, 2.55, 0.55), V(x, h + 0.1, 0.1), V(x, H, -0.15), V(x * 0.75 + 0.3, H + 0.75, -0.2)] });
  }
  return { slots, leds, direct: true, pivot: { obj: top, axis: 'x', open: 1.35 } };
}
function nanoK3(t, g) { // quatre moyeux sur les flancs, entraîneurs entre les bobines, tubes sortant par le dessus ouvert
  const pale = white(), slots = [], leds = [], hw = 2.1, top = Y0 + 5.36;
  for (const q of [-1, 1]) { box(g, pale, 0.34, 0.5, 0.62, q * (hw + 0.15), 2.72, 0.05, 0.06); box(g, M.black, 0.04, 0.3, 0.4, q * (hw + 0.33), 2.72, 0.05, 0.02); }
  [[-1, 1], [-1, 0], [1, 0], [1, 1]].forEach(([q, up], i) => {
    const c = V(q * (hw + 0.48), up ? 3.88 : 1.56, -0.3), x = (i - 1.5) * 0.56, led = glow(0xffffff, 2.5); leds.push(led); hub(g, pale, q, c.x, c.y, c.z);
    box(g, led, 0.02, 0.05, 0.05, q * (hw + 0.355), 2.72 + (up ? 0.08 : -0.08), 0.05, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, dir: up ? 1 : -1, ptfe: 2, tool: i, feed: [V(q * (hw + 0.2), 2.72 + (up ? 0.12 : -0.12), 0.2), V(q * (hw + 0.12), 2.72, -1.2), V(q * (hw - 0.4), 4.4, -2.66), V(x * 1.9, top + 0.3, -2.2), V(x * 1.8, top + 0.95, -2.0), V(x * 1.5, top + 1.25, -1.72), V(x * 1.25, top + 0.95, -1.5)] });
  });
  return { slots, leds, tools: true };
}
function nanoI8(t, g) { // supports blancs derrière les colonnes, deux bobines de chaque côté
  const pale = white(), slots = [], leds = [], cz = -t.D * 0.17, H = 4.56, z = cz - 0.95;
  for (const q of [-1, 1]) { box(g, pale, 0.16, 3.2, 0.3, q * 1.5, 2.3, z + 0.25, 0.05); box(g, pale, 0.18, 0.24, 0.9, q * 1.5, 0.9, z + 0.4, 0.05); box(g, pale, 0.18, 0.24, 0.9, q * 1.5, 3.5, z + 0.4, 0.05); }
  [[-1, 1], [-1, 0], [1, 1], [1, 0]].forEach(([q, up], i) => {
    const c = V(q * 1.96, up ? 3.32 : 1.2, z), fx = q * (1.82 + (up ? 0 : 0.16)), fy = c.y + 0.72, led = glow(0xffffff, 2.5); leds.push(led); hub(g, pale, q, c.x, c.y, c.z);
    box(g, pale, 0.5, 0.12, 0.16, q * 1.84, fy, cz - 0.02, 0.03); box(g, led, 0.06, 0.03, 0.02, q * 1.72, fy, cz + 0.065, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, dir: -1, ptfe: 2, feed: [V(fx, fy, cz - 0.02), V(fx, Math.max(fy + 0.3, H - 0.3), cz + 0.02), V(q * 1.6, H + 0.95, cz + 0.12)] });
  });
  return { slots, leds, direct: true };
}
Object.assign(CREALITY_AMS.cfs, { build: cfs }); Object.assign(CREALITY_AMS.cfsc, { build: cfs }); Object.assign(CREALITY_AMS.cfslite, { build: lite }); Object.assign(CREALITY_AMS.nano_k3, { build: nanoK3 }); Object.assign(CREALITY_AMS.nano_i8, { build: nanoI8 });
