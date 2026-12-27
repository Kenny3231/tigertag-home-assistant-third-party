// Appareils TigerTag (TigerPOD, TigerScale, TigerSpool, Tiger Touch), nuancier mural et petits objets. 1 unité = 100 mm.
// Formes d'après les photos et plans du wiki officiel ; origine : centre de l'appareil, posé sur y = 0, face vers +z.
import * as THREE from 'three';
import * as T from './textures.js';
import { MASCOTTE } from './mascotte.js';
import { M, phys, glow, printed, box, rod, extr, rr, side, plate, cut, drawLogo, cable, FONT } from './parts.js';
import { PORTABLES } from './portables.js';
import { DECORS } from './decors.js';
import { TEXTS } from './textes.js';
import { strip } from './lumieres.js';
import { tl } from './i18n.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), GREEN = '#2fd08a', AMBER = '#f2a93b', INK = '#15171b', CARD = '#20232a', DIM = '#8d939c';
const group = (p, x, y, z, rx = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0, 'YXZ'); p.add(g); return g; };
const feet = (p, w, d) => { for (const x of [-w, w]) for (const z of [-d, d]) rod(p, M.rubber, 0.07, 0.04, 'y', x, 0.02, z, 20); };
const usb = (p, x, y, z) => { box(p, M.gloss, 0.11, 0.05, 0.02, x, y, z, 0.02); box(p, M.rubber, 0.12, 0.07, 0.24, x, y, z - 0.12, 0.03); };
const onSide = (p, s, x, y, z) => group(p, s * x, y, z, 0, s * Math.PI / 2); // repère collé sur le flanc droit (s = 1) ou gauche (-1)

// ── Dessin des écrans ───────────────────────────────────────────────────────
function pen(c, k) { // unités de l'écran d'origine, k = finesse
  const o = { c, t(s, x, y, size, color = '#fff', align = 'left', weight = 500, max) { c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size * k}px ${FONT}`; let q = String(s); if (max) while (q.length > 2 && c.measureText(q).width > max * k) q = q.slice(0, -2).trimEnd() + '…'; c.fillText(q, x * k, y * k); },
    r(x, y, w, h, r, fill, stroke) { c.beginPath(); c.roundRect(x * k, y * k, w * k, h * k, r * k); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.4 * k; c.stroke(); } },
    dot(x, y, r, color) { c.beginPath(); c.arc(x * k, y * k, r * k, 0, 7); c.fillStyle = color; c.fill(); },
    arc(x, y, r, a, b, w, color) { c.beginPath(); c.arc(x * k, y * k, r * k, a, b); c.strokeStyle = color; c.lineWidth = w * k; c.lineCap = 'round'; c.stroke(); },
    wifi(x, y, s = 1, color = GREEN) { for (const r of [4, 8, 12]) o.arc(x, y + 5 * s, r * s, -Math.PI * 0.76, -Math.PI * 0.24, 2.2 * s, color); o.dot(x, y + 5 * s, 1.6 * s, color); },
    gear(x, y, r, color = '#fff') { for (let i = 0; i < 8; i++) { c.save(); c.translate(x * k, y * k); c.rotate(i * Math.PI / 4); c.fillStyle = color; c.fillRect(-r * 0.2 * k, -r * k, r * 0.4 * k, r * 0.5 * k); c.restore(); } o.arc(x, y, r * 0.55, 0, 7, r * 0.42, color); },
    bulb(x, y, r, color) { o.arc(x, y - r * 0.25, r * 0.62, Math.PI * 0.75, Math.PI * 2.25, 2, color); o.r(x - r * 0.3, y + r * 0.42, r * 0.6, r * 0.42, 1.5, color); } };
  return o;
}
const screen = (p, w, h, pw, k, draw) => { const m = plate(p, w, h, 0, 0, 0, () => {}, pw * k / w, { glow: 1.05 }), tex = m.userData.tex, c = tex.image.getContext('2d'); m.userData.draw = s => { draw(pen(c, c.canvas.width / pw), s); tex.needsUpdate = true; }; m.userData.draw(null); Object.assign(m.material, { roughness: 0.42, specularIntensity: 0.12 }); return m; };
const contrast = hex => { const n = parseInt(hex.slice(1, 7), 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) > 140 ? '#15171b' : '#fff'; };
const fade = (o, s, x, y, r) => { if (!s.colors) return o.dot(x, y, r, s.color); const g = o.c.createLinearGradient(0, (y - r) * 2, 0, (y + r) * 2); s.colors.forEach((q, i) => g.addColorStop(i / (s.colors.length - 1), q)); o.dot(x, y, r, g); };

function scaleScreen(o, s) { // 480 × 320
  o.c.fillStyle = INK; o.c.fillRect(0, 0, 9999, 9999); o.r(14, 12, 104, 26, 6, AMBER); o.t('TigerScale', 66, 26, 15, '#1b1206', 'center', 700); o.wifi(424, 22); o.gear(456, 25, 11);
  const d = s?.spool; o.r(14, 50, 272, 196, 12, CARD); o.r(296, 50, 170, 196, 12, CARD);
  o.t(d ? d.unknown ? '—' : `${d.weight} g` : '0 g', 32, 96, 58, '#fff', 'left', 600);
  if (d) {
    fade(o, d, 44, 152, 11); o.c.strokeStyle = '#ffffff55'; o.c.lineWidth = 2; o.c.stroke(); o.t(d.name, 64, 153, 22, '#fff', 'left', 600, 212); o.t([d.brand, d.material].filter(Boolean).join(' · '), 32, 185, 17, DIM, 'left', 400, 244);
    const pct = d.unknown ? 0 : Math.min(1, d.weight / (d.cap || 1000)), a = -Math.PI / 2; o.r(32, 212, 236, 10, 5, '#343842'); if (pct) o.r(32, 212, Math.max(10, 236 * pct), 10, 5, pct < 0.35 ? AMBER : GREEN);
    o.arc(381, 118, 42, 0, 7, 9, '#343842'); if (pct) o.arc(381, 118, 42, a, a + Math.PI * 2 * pct, 9, pct < 0.35 ? AMBER : GREEN); o.t(d.unknown ? '?' : `${Math.round(pct * 100)} %`, 381, 120, 23, '#fff', 'center', 600);
    o.t(tl('Buse'), 314, 190, 15, DIM, 'left', 400); o.t(`${d.nozzle}°`, 450, 190, 16, '#fff', 'right', 500); o.t(tl('Plateau'), 314, 218, 15, DIM, 'left', 400); o.t(`${d.bed}°`, 450, 218, 16, '#fff', 'right', 500);
  } else { o.t(tl('Pose une bobine'), 32, 153, 21, DIM, 'left', 400); o.arc(381, 118, 42, 0, 7, 9, '#343842'); o.t('—', 381, 120, 24, DIM, 'center'); }
  for (const [i, t] of [tl('Tare'), tl('Historique'), tl('Réglages')].entries()) { o.r(14 + i * 154, 258, 144, 48, 10, CARD); o.t(t, 86 + i * 154, 283, 17, '#e6e8eb', 'center', 500); }
}
function spoolScreen(o, s) { // 240 × 320
  o.c.fillStyle = INK; o.c.fillRect(0, 0, 9999, 9999); o.t(s?.printer || 'TigerSpool', 14, 24, 20, '#fff', 'left', 600, 180); o.gear(220, 24, 9);
  const all = s?.slots || [], ext = all.filter(q => q.ext), rows = [...new Set(all.filter(q => !q.ext).map(q => q.unit))].map(u => all.filter(q => q.unit === u && !q.ext)); if (!all.length) return o.t(tl('Aucun emplacement'), 120, 170, 17, DIM, 'center', 400);
  const h = Math.min(92, 262 / (rows.length + (ext.length ? 1 : 0))), tile = (q, x, y, w) => { o.t(q.label, x + w / 2, y + 7, 12, DIM, 'center', 500); if (q.color) { o.r(x + 3, y + 17, w - 6, h - 44, 7, q.color, '#ffffff44'); o.t(q.material, x + w / 2, y + 17 + (h - 44) / 2, 13, contrast(q.color), 'center', 700, w - 8); o.t(q.brand, x + w / 2, y + h - 16, 11, '#d5d8dc', 'center', 400, w - 2); } else o.r(x + 3, y + 17, w - 6, h - 44, 7, null, '#4a4f59'); };
  let y = 48; if (ext.length) { tile(ext[0], 10, y, 54); y += h; } rows.forEach(r => { const w = Math.min(54, 224 / r.length); r.forEach((q, i) => tile(q, 8 + i * w, y, w)); y += h; });
}
const TONE = { 'En pause': AMBER, 'Préparation': AMBER, 'Impression': '#4aa3ff' }, tone = p => p.bad ? '#ef6a6a' : TONE[p.status] || GREEN;
function touchScreen(o, s) { // 800 × 480
  const list = s?.printers || [], cards = s?.view === 'cards' || (s?.view !== 'list' && list.length <= 2), first = q => String(q || '--').split(' ')[0] + (q ? '°' : '');
  o.c.fillStyle = INK; o.c.fillRect(0, 0, 9999, 9999); o.t(tl('Imprimantes'), 24, 34, 25, '#fff', 'left', 500); o.wifi(664, 28, 1.25); o.dot(704, 26, 6, GREEN); o.r(693, 34, 22, 10, 5, GREEN); o.gear(760, 32, 16);
  const buttons = (p, x, y, w, h) => { o.r(x, y, w, h, 9, '#292d35'); o.bulb(x + w / 2, y + h / 2, h * 0.3, p.bad ? '#50545c' : AMBER); o.r(x + w + 8, y, w, h, 9, '#23262d'); for (const d of [-7, 2]) o.r(x + w * 1.5 + 8 + d, y + h / 2 - 9, 6, 18, 1, p.running ? '#e4e6e9' : '#6b7079'); o.r(x + 2 * w + 16, y, w, h, 9, '#33232a', '#a34b52'); o.r(x + w * 2.5 + 7, y + h / 2 - 9, 18, 18, 3, p.running ? '#e4616a' : '#8c464d'); };
  if (cards) list.slice(0, 2).forEach((p, i) => {
    const x = 16 + i * 390; o.r(x, 66, 378, 398, 12, CARD); o.r(x + 12, 78, 34, 34, 17, '#2f343d'); o.r(x + 22, 87, 6, 16, 1, '#fff'); o.r(x + 31, 87, 6, 16, 1, '#fff'); o.t(p.name, x + 58, 96, 21, '#fff', 'left', 500, 170); o.t(tl(p.status), x + 362, 95, 17, '#c6cad0', 'right', 400); o.dot(x + 350 - o.c.measureText(tl(p.status)).width / (o.c.canvas.width / 800), 95, 6, tone(p));
    o.arc(x + 66, 192, 42, 0, 7, 10, '#333842'); if (p.pct) o.arc(x + 66, 192, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.pct / 100, 10, tone(p)); o.t(p.pct === null ? '--' : `${Math.round(p.pct)} %`, x + 66, 194, 21, '#fff', 'center', 500); buttons(p, x + 126, 165, 74, 54);
    o.t(tl('Couche'), x + 14, 262, 15, DIM, 'left', 400); o.t(p.layers || '--', x + 14, 285, 17, '#fff'); o.t(tl('Temps restant'), x + 14, 318, 15, DIM, 'left', 400); o.t(p.left || '--', x + 14, 341, 17, '#fff'); o.t(tl('Fin estimée'), x + 190, 318, 15, DIM, 'left', 400); o.t(p.end || '--:--', x + 190, 341, 17, '#fff');
    [[tl('Buse'), p.nozzle], [tl('Plateau'), p.bed], [tl('Chambre'), p.chamber]].forEach(([n, v], j) => { o.r(x + 12 + j * 119, 378, 113, 72, 9, '#292d35'); o.t(n, x + 68 + j * 119, 397, 13, DIM, 'center', 400); o.t(first(v), x + 68 + j * 119, 425, 23, '#fff', 'center', 500); });
  }); else list.slice(0, 5).forEach((p, i) => {
    const y = 66 + i * 82; o.r(16, y, 690, 74, 11, CARD); o.r(28, y + 18, 38, 38, 19, '#2f343d'); o.r(39, y + 28, 7, 18, 1, '#fff'); o.r(49, y + 28, 7, 18, 1, '#fff'); o.t(p.name, 80, y + 25, 21, p.bad ? DIM : '#fff', 'left', 500, 190); o.dot(86, y + 53, 5.5, tone(p)); o.t(tl(p.status), 98, y + 53, 15, p.bad ? '#ef6a6a' : '#aeb3bb', 'left', 400, 170);
    o.t(p.pct === null ? '--' : `${Math.round(p.pct)} %`, 284, y + 25, 20, '#fff'); if (p.left) o.t(p.left, 432, y + 25, 15, DIM, 'right', 400); o.r(284, y + 46, 150, 7, 3.5, '#333842'); if (p.pct) o.r(284, y + 46, Math.max(7, 1.5 * p.pct), 7, 3.5, tone(p)); o.t(first(p.nozzle), 492, y + 24, 17, '#fff', 'right'); o.t(first(p.bed), 492, y + 52, 17, '#fff', 'right'); buttons(p, 514, y + 11, 54, 52);
  });
  if (!cards) for (const [y, d] of [[66, -1], [267, 1]]) { o.r(724, y, 60, 192, 11, CARD); o.c.strokeStyle = d > 0 && list.length > 5 ? '#fff' : '#555a63'; o.c.lineWidth = o.c.canvas.width / 800 * 4; o.c.beginPath(); for (const [a, b] of [[-10, -5], [0, 5], [10, -5]]) o.c.lineTo((754 + a) * o.c.canvas.width / 800, (y + 96 + b * d) * o.c.canvas.width / 800); o.c.stroke(); }
}

// ── TigerScale V3 : bobine debout entre deux lecteurs, écran 3,5″ incliné ────
function tigerScale(g, { color, color2 }) {
  const c1 = printed(color), c2 = printed(color2), cz = -0.22; feet(g, 0.5, 0.72);
  side(g, c2, [[-0.94, 0.04], [0.92, 0.04], [0.9, 0.15], [-0.94, 0.15]], 1.3, 0);
  side(g, c1, [[-0.92, 0.16], [0.42, 0.16], [0.22, 0.68], [-0.92, 0.68]], 1.26, 0, 0.025); // corps
  side(g, c2, [[0.46, 0.16], [0.9, 0.16], [0.6, 1.02], [0.41, 1.02], [0.26, 0.68]], 1.3, 0, 0.025); // capot d'écran
  for (const s of [-1, 1]) {
    const cheek = new THREE.Shape(); cheek.moveTo(-0.44, 0.69); cheek.absarc(0, 0.69, 0.42, Math.PI, 0, true); cheek.lineTo(-0.44, 0.69); const k = side(g, c2, cheek, 0.12, s * 0.5); k.position.z = cz;
    box(g, c2, 0.09, 1.0, 0.56, s * 0.455, 1.2, cz, 0.02); box(g, c1, 0.09, 1.0, 0.56, s * 0.545, 1.2, cz, 0.03); // berceau noir, capot de couleur
    const f = onSide(g, s, 0.592, 1.28, cz); cut(f, 0.36, 0.52, 0, 0, 0, (c, w, h) => { drawLogo(c, w / 2, h * 0.4, w * 0.98); }, 500);
    const v = onSide(g, s, 0.633, 0.42, -0.3); cut(v, 0.98, 0.34, 0, 0, 0, (c, w, h) => { c.fillStyle = '#08090a'; for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) { c.save(); c.translate(w * (0.05 + i * 0.069), h * (0.14 + r * 0.24)); c.transform(1, 0, -s * 0.35, 1, 0, 0); c.beginPath(); c.roundRect(-w * 0.012, -h * 0.085, w * 0.024, h * 0.17, w * 0.01); c.fill(); c.restore(); } }, 500); // ouïes
    for (const z of [-0.84, 0.2]) { const e = onSide(g, s, 0.634, z < 0 ? 0.6 : 0.24, z); rod(e, M.steel, 0.024, 0.012, 'z', 0, 0, 0, 16); }
  }
  for (const [a, b] of [[0.2, 0.46], [-0.9, -0.66]]) side(g, c2, a > 0 ? [[a - 0.12, 0.69], [a + 0.03, 0.69], [a + 0.03, 0.82]] : [[a, 0.69], [b + 0.12, 0.69], [a, 0.86]], 0.72, 0, 0.01); // cales
  box(g, M.alu, 0.5, 0.03, 0.4, 0, 0.7, cz, 0.01); // plateau de pesée
  const f = group(g, 0, 0.6, 0.782, -0.336); box(f, M.gloss, 1.06, 0.74, 0.03, 0, 0, 0, 0.03); const s = screen(f, 0.9, 0.6, 480, 2, scaleScreen); s.position.z = 0.017; usb(g, 0.3, 0.32, -0.95);
  return { port: [0.3, 0.32, -1.18], slot: { label: tl('Sur la TigerScale'), base: V(0, 0.73, cz), out: V(0, 1.7, 1.2) }, screen: s, sees: 'spool' };
}
// lecteur ACR122U : cadre blanc, façade et voyant
function reader(p, w, h, face, led, w2 = 0.8) { box(p, M.white, w, h, 0.07, 0, 0, 0, 0.035); box(p, face, w * 0.9, h * (led ? 0.86 : 0.88), 0.02, 0, led ? h * 0.05 : 0, 0.035, 0.03); cut(p, w * w2, w * w2 * 0.86, 0, led ? h * 0.05 : 0, 0.047, (c, a, b) => drawLogo(c, a / 2, b / 2, a * 0.96), 500); if (led) { const l = rod(p, glow(0x35ff6a, 2.4), 0.022, 0.012, 'z', -w * 0.28, -h * 0.445, 0.036, 16); l.castShadow = false; } }
function podMini(g, { color }) {
  const c1 = printed(color), R = 1.02, cy = 1.53, arc = new THREE.Shape(); feet(g, 0.5, 0.32); arc.moveTo(-0.46, 0.04); arc.lineTo(0.46, 0.04); for (let i = 0; i <= 24; i++) { const z = 0.46 - i / 24 * 0.92; arc.lineTo(z, cy - Math.sqrt(R * R - z * z)); }
  side(g, c1, arc, 0.78, 0);
  for (const s of [-1, 1]) {
    side(g, c1, [[-0.46, 0.04], [0.46, 0.04], [0.46, 1.6], [0.36, 1.74], [-0.36, 1.74], [-0.46, 1.6]], 0.2, s * 0.49, 0.02); box(g, M.black, 0.206, 0.012, 0.93, s * 0.49, 1.5, 0, 0);
    const f = onSide(g, s, 0.6, 0.98, 0); reader(f, 0.66, 0.98, c1, true);
  }
  for (const s of [-1, 1]) side(g, c1, [[0.47, 0.05], [0.6, 0.12], [0.6, 0.22], [0.47, 0.3]], 0.44, s * 0.25, 0.012); // nez en deux parties
  usb(g, 0, 0.2, -0.47); return { port: [0, 0.2, -0.7], slot: { label: tl('Sur le TigerPOD'), base: V(0, 0.51, 0), out: V(0, 1.6, 1.2) } };
}
function pod(g, { color }) {
  const c1 = printed(color), dark = printed(new THREE.Color(color).multiplyScalar(0.6)); feet(g, 0.4, 0.8);
  side(g, c1, [[-0.92, 0.04], [0.92, 0.04], [1.02, 0.16], [-1.02, 0.16]], 0.9, 0); side(g, c1, [[-0.7, 0.16], [0.7, 0.16], [0.86, 0.5], [0.76, 0.5], [0.45, 0.29], [0, 0.2], [-0.45, 0.29], [-0.76, 0.5], [-0.86, 0.5]], 0.72, 0, 0.01); // fond et berceau
  for (const s of [-1, 1]) {
    side(g, c1, [[-0.96, 0.06], [0.96, 0.06], [1.05, 0.18], [1.05, 0.98], [-1.05, 0.98], [-1.05, 0.18]], 0.17, s * 0.5, 0.02);
    const lip = side(g, c1, [[-1.09, 0.8], [1.09, 0.8], [1.09, 1.08], [-1.09, 1.08]], 0.1, s * 0.62, 0.02); lip.rotation.set(0, -Math.PI / 2, 0); // rebord évasé
    box(g, c1, 1.12, 0.62, 0.1, 0, 0.42, s * 1.02, 0.03); for (const y of [0.24, 0.42, 0.6]) box(g, dark, 1.0, 0.012, 0.11, 0, y, s * 1.02, 0); // bouts cannelés
    const f = onSide(g, s, 0.6, 0.45, 0); for (let i = 0; i < 6; i++) { const b = box(f, dark, 0.018, 0.66, 0.016, -0.42 - i * 0.1, 0, -0.005, 0); b.rotation.z = -0.62; b.scale.y = 0.9; }
    for (const [x, y, w] of [[0.76, 0.2, 0.42], [0.76, -0.02, 0.42], [0.8, -0.16, 0.34]]) box(f, dark, w, 0.018, 0.016, x, y, -0.005, 0); // lignes « circuit »
    const u = onSide(g, s, 0.675, 0.95, 0); cut(u, 2.1, 0.2, 0, 0, 0, (c, w, h) => { c.strokeStyle = '#0a0a0b'; c.globalAlpha = 1; c.lineWidth = h * 0.05; for (const [o, y] of [[0.05, 0.3], [0.55, 0.3]]) { c.beginPath(); c.moveTo(w * o, h * y); c.lineTo(w * (o + 0.12), h * y); c.lineTo(w * (o + 0.15), h * 0.72); c.lineTo(w * (o + 0.27), h * 0.72); c.lineTo(w * (o + 0.3), h * y); c.lineTo(w * (o + 0.4), h * y); c.stroke(); } }, 400);
    const r = onSide(g, s, 0.63, 0.44, -s * 0.12); reader(r, 0.98, 0.65, M.gloss, false, 0.46);
  }
  const e = group(g, 0, 0.44, 1.078); cut(e, 0.62, 0.53, 0, 0, 0, (c, w, h) => drawLogo(c, w / 2, h / 2, w * 0.98), 500); usb(g, 0.3, 0.2, -1.08);
  return { port: [0.3, 0.2, -1.3], slot: { label: tl('Sur le TigerPOD'), base: V(0, 0.22, 0), out: V(0, 1.8, 1.2) } };
}
// ── TigerSpool : boîtier incliné, écran 2″, support de bobine à gauche ou à droite ──
function tigerSpool(g, { color, color2, hand }) {
  const c1 = printed(color), c2 = printed(color2), s = hand === 'droite' ? 1 : -1, x = s * 0.79, a = 0.829; feet(g, 0.24, 0.36);
  side(g, c2, [[-0.48, 0.03], [0.5, 0.03], [0.5, 0.1], [-0.48, 0.1]], 0.66, 0); side(g, c1, [[-0.47, 0.11], [0.49, 0.11], [0.49, 0.26], [-0.2, 0.89], [-0.47, 0.89]], 0.65, 0, 0.025);
  const f = group(g, 0, 0.6, 0.165, -a); box(f, M.gloss, 0.42, 0.54, 0.02, 0, 0.07, 0, 0.03); const m = screen(f, 0.36, 0.48, 240, 2, spoolScreen); m.position.set(0, 0.07, 0.012);
  cut(f, 0.56, 0.085, 0, 0.405, 0.004, (c, w, h) => { c.fillStyle = '#0a0b0d'; c.font = `800 ${h * 0.86}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TIGER SPOOL', w / 2, h * 0.56, w); }, 900);
  for (let i = 0; i < 4; i++) box(f, M.inner, 0.46, 0.018, 0.012, 0, -0.27 - i * 0.045, 0.0, 0.004); // ouïes
  box(g, c2, 0.9, 0.05, 0.16, x * 0.62, 0.055, 0.5, 0.015); box(g, c2, 0.9, 0.05, 0.16, x * 0.62, 0.055, -0.4, 0.015);
  for (const z of [0.5, -0.5]) side(g, c2, z > 0 ? [[0.38, 0.03], [0.64, 0.03], [0.64, 0.3], [0.38, 0.17]] : [[-0.64, 0.03], [-0.38, 0.03], [-0.38, 0.17], [-0.64, 0.3]], 0.74, x, 0.015); // patins
  usb(g, 0, 0.3, -0.49); return { port: [0, 0.3, -0.72], slot: { label: tl('Sur le TigerSpool'), base: V(x, 0.1, 0), out: V(0, 1.6, 1.2) }, screen: m, sees: 'printer' };
}
// ── Tiger Touch : écran 5″ sur ses pieds ────────────────────────────────────
function tigerTouch(g, { color }) {
  const c1 = phys({ color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }), f = group(g, 0, 0.55, 0, -0.32);
  extr(f, c1, rr(1.34, 0.9, 0.08), 0.13, 0, 0, -0.085, 0.02); extr(f, M.gloss, rr(1.3, 0.86, 0.07), 0.012, 0, 0, 0.06, 0.006); const s = screen(f, 1.1, 0.66, 800, 1.6, touchScreen); s.position.set(0, 0.02, 0.0805);
  box(f, M.inner, 0.03, 0.16, 0.05, 0.692, 0.1, -0.02, 0.01); for (let i = 0; i < 9; i++) box(f, M.inner, 0.5, 0.012, 0.01, 0, 0.2 - i * 0.03, -0.106, 0); // carte SD, ouïes arrière
  for (const x of [-0.42, 0.42]) side(g, c1, [[0.24, 0.02], [0.3, 0.05], [0.28, 0.14], [0.17, 0.14], [0.12, 0.08], [-0.34, 0.08], [-0.36, 0.02]], 0.1, x, 0.012), box(g, c1, 0.1, 0.4, 0.05, x, 0.24, -0.2, 0.02).rotation.x = -0.1;
  box(f, M.rubber, 0.12, 0.07, 0.24, 0.35, -0.2, -0.22, 0.03); return { port: [0.35, 0.36, -0.38], screen: s, sees: 'printers' };
}
// ── BIGTREETECH Pad 7 : écran Klipper 7″ (185,7 × 124,8 × 39,5 mm), à poser sur une imprimante ─
function padScreen(o, s) { // 1024 × 600, page d'impression façon KlipperScreen
  const first = q => String(q || '--').split(' ')[0] + (q ? '°' : ''), BARS = ['#ff8a1f', '#17b8b0', '#d61fb0', '#c5e01b']; o.c.fillStyle = '#101314'; o.c.fillRect(0, 0, 9999, 9999);
  o.r(0, 0, 92, 600, 0, '#1a1e20'); o.c.lineJoin = 'round'; for (const q of [-1, 1]) for (const r of [-1, 1]) o.r(46 + q * 13 - 10, 210 + r * 13 - 10, 20, 20, 4, null, '#dfe3e5'); o.arc(46, 70, 24, 0, 7, 3, '#dfe3e5'); o.r(36, 68, 22, 4, 1, '#dfe3e5'); o.r(30, 330, 32, 40, 4, null, '#dfe3e5'); o.arc(46, 530, 24, 0, 7, 5, '#f0373c'); o.r(43, 516, 6, 18, 2, '#f0373c'); o.dot(46, 543, 4, '#f0373c');
  [[tl('Buse'), s?.nozzle], [tl('Plateau'), s?.bed]].forEach(([n, v], i) => { const x = 116 + i * 240; o.r(x, 22, 6, 46, 2, BARS[i]); o.t(n, x + 18, 45, 27, '#cfd4d7', 'left', 400, 120); o.t(first(v), x + 212, 45, 29, '#fff', 'right'); }); o.t(s?.name || '', 1000, 45, 27, '#cfd4d7', 'right', 400, 330);
  const pct = s?.pct ?? null; o.arc(270, 285, 128, 0, 7, 20, '#262b2e'); if (pct) o.arc(270, 285, 128, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct / 100, 20, s.bad ? '#f0373c' : BARS[1]); o.t(pct === null ? '--' : `${Math.round(pct)} %`, 270, 287, 62, '#fff', 'center', 600);
  o.t(tl(s?.status || 'Prête'), 470, 140, 44, s?.bad ? '#f2c200' : '#fff', 'left', 600, 530); [['Couche', s?.layers], ['Temps restant', s?.left], ['Fin estimée', s?.end]].forEach(([n, v], i) => { o.t(tl(n), 470, 222 + i * 72, 28, '#9aa2a6', 'left', 400, 270); o.t(v || '--', 1000, 222 + i * 72, 32, '#fff', 'right'); });
  BARS.forEach((c, i) => { const x = 112 + i * 226; o.r(x, 452, 212, 126, 4, '#1a1e20'); o.r(x, 572, 212, 7, 1, c); const u = x + 106, on = s?.running ? '#fff' : '#6d7478'; if (!i) for (const d of [-15, 5]) o.r(u + d, 490, 10, 40, 1, on); if (i === 1) o.r(u - 19, 491, 38, 38, 4, on); if (i === 2) { o.arc(u, 526, 11, 0, 7, 5, '#fff'); o.r(u - 6, 482, 12, 38, 6, null, '#fff'); } if (i === 3) o.gear(u, 510, 24); });
}
const RED_ALU = phys({ color: 0xa3202c, metalness: 0.7, roughness: 0.4 });
function pad7(g) {
  const f = group(g, 0, 0.66, 0, -0.3), W = 0.905, H = 0.6, q = [[-W + 0.1, H], [-0.5, H], [-0.47, H - 0.035], [0.47, H - 0.035], [0.5, H], [W - 0.1, H], [W, H - 0.1], [W, -H + 0.1], [W - 0.1, -H], [0.5, -H], [0.47, -H + 0.035], [-0.47, -H + 0.035], [-0.5, -H], [-W + 0.1, -H], [-W, -H + 0.1], [-W, H - 0.1]].reverse().map(p => new THREE.Vector2(...p));
  extr(f, M.black, new THREE.Shape(q), 0.17, 0, 0, -0.1, 0.022); extr(f, M.gloss, rr(1.72, 1.1, 0.04), 0.01, 0, 0, 0.088, 0.006); const s = screen(f, 1.542, 0.859, 1024, 1, padScreen); s.position.set(0, 0.05, 0.106);
  cut(f, 0.42, 0.06, 0, -0.455, 0.106, (c, w, h) => { c.fillStyle = '#e8eaeb'; c.font = `700 ${h * 0.95}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BIGTREETECH', w / 2, h * 0.55, w); }, 700);
  for (const y of [0.12, 0.28]) box(f, M.gloss, 0.02, 0.1, 0.07, -0.93, y, -0.01, 0.01); // boutons
  box(f, M.black, 1.0, 0.95, 0.12, 0, -0.02, -0.17, 0.03); for (let i = 0; i < 12; i++) box(f, RED_ALU, 0.022, 0.4, 0.06, -0.253 + i * 0.046, -0.12, -0.255, 0); box(f, RED_ALU, 0.56, 0.4, 0.02, 0, -0.12, -0.232, 0);
  for (const x of [-0.42, 0.42]) box(g, M.black, 0.12, 0.62, 0.06, x, 0.29, -0.37, 0.02).rotation.x = 0.28; box(g, M.black, 1.3, 0.05, 0.75, 0, 0.025, -0.12, 0.02); // béquille et support posé sur le chapeau
  return { screen: s };
}
// ── Petits objets ───────────────────────────────────────────────────────────
function lamp(g, { color }) {
  const c1 = phys({ color, roughness: 0.38, metalness: 0.15, clearcoat: 0.4 }), arm = (a, b) => { const d = b.clone().sub(a), m = rod(g, M.steel, 0.035, d.length(), 'y', 0, 0, 0, 14); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  const A = V(0, 0.2, -0.1), B = V(0, 2.5, -0.55), C = V(0, 3.75, 0.95); rod(g, c1, 0.62, 0.12, 'y', 0, 0.06, 0, 64); rod(g, c1, 0.12, 0.16, 'y', 0, 0.18, -0.1, 24);
  for (const x of [-0.07, 0.07]) { const o = V(x, 0, 0); arm(A.clone().add(o), B.clone().add(o)); arm(B.clone().add(o), C.clone().add(o)); } for (const p of [B, C]) rod(g, c1, 0.09, 0.26, 'x', 0, p.y, p.z, 24);
  const h = group(g, 0, 3.7, 1.0, 0.35), pts = [[0.12, 0.2], [0.16, 0.18], [0.2, 0], [0.56, -0.48], [0.58, -0.52], [0.54, -0.5], [0.18, -0.02]].map(p => new THREE.Vector2(...p)), shade = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), c1); c1.side = THREE.DoubleSide; shade.castShadow = shade.receiveShadow = true; h.add(shade);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), glow(0xffd6a0, 5, true)); b.position.y = -0.3; h.add(b); const l = new THREE.PointLight(0xffc98a, 9, 13, 1.8); l.position.set(0, 3.1, 1.2); g.add(l); return { port: [0, 0.08, -0.6] };
}
function cuttingMat(g, { color }) { // tapis A4, spatule et réglet
  box(g, phys({ color, roughness: 0.85 }), 3, 0.03, 2.1, 0, 0.015, 0, 0.012); const m = cut(g, 2.94, 2.04, 0, 0.032, 0, (c, w, h) => { const k = w / 29.4; c.strokeStyle = c.fillStyle = '#e8e6d8'; for (let i = 0; i <= 28; i++) { c.lineWidth = i % 5 ? 1.6 : 4; c.beginPath(); c.moveTo((0.7 + i) * k, 0.7 * k); c.lineTo((0.7 + i) * k, h - 0.7 * k); c.stroke(); } for (let i = 0; i <= 19; i++) { c.lineWidth = i % 5 ? 1.6 : 4; c.beginPath(); c.moveTo(0.7 * k, (0.7 + i) * k); c.lineTo(w - 0.7 * k, (0.7 + i) * k); c.stroke(); } }, 240); m.rotation.x = -Math.PI / 2;
  const s = group(g, 0.6, 0.05, -0.42, 0, 0.5); side(s, M.steel, [[-0.55, 0], [-0.55, 0.012], [0.35, 0.03], [0.35, 0]], 0.5, 0, 0); box(s, M.black, 0.26, 0.14, 1.0, 0, 0.07, 0.8, 0.06); // spatule
  const r = group(g, -0.9, 0.035, 0.55, 0, 0.12); box(r, M.steel, 0.2, 0.012, 1.7, 0, 0.006, -0.2, 0); const t = plate(r, 0.2, 1.7, 0, 0.0125, -0.2, (c, w, h) => { c.fillStyle = '#c4c8cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1e20'; for (let i = 0; i <= 160; i++) c.fillRect(0, h * (0.02 + i * 0.006), w * (i % 10 ? i % 5 ? 0.22 : 0.34 : 0.5), 1.5); }, 420); t.rotation.x = -Math.PI / 2; t.material.metalness = 0.8; t.material.roughness = 0.35; return {};
}
function benchy(g, { color }) { // 60 mm : coque lissée, cabine, cheminée
  const c = printed(color), N = 26, S = 16, pos = [], idx = []; c.side = THREE.DoubleSide;
  for (let i = 0; i <= N; i++) { const u = i / N, x = -0.3 + 0.6 * u, w = 0.155 * Math.min(1, (1 - u) * 3.2) ** 0.55 * (0.86 + 0.14 * Math.min(1, u * 5)), top = 0.15 + 0.1 * u ** 2.2; for (let j = 0; j <= S; j++) { const a = j / S * Math.PI, y = top - Math.sin(a) ** 0.55 * (top - 0.004 - 0.03 * u ** 4), t = (y / top) ** 0.35; pos.push(x + 0.03 * u * (y / top), y, Math.cos(a) * w * (0.72 + 0.28 * t)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [0, 0]), 2)); q.setIndex(idx); q.computeVertexNormals(); const hull = new THREE.Mesh(q, c); hull.castShadow = hull.receiveShadow = true; g.add(hull);
  box(g, c, 0.52, 0.012, 0.24, -0.03, 0.135, 0, 0); box(g, c, 0.02, 0.155, 0.3, -0.295, 0.09, 0, 0.005); // pont, tableau arrière
  for (const x of [-0.13, 0.09]) for (const z of [-0.09, 0.09]) box(g, c, 0.03, 0.22, 0.022, x, 0.25, z, 0.004); for (const z of [-0.09, 0.09]) box(g, c, 0.24, 0.08, 0.02, -0.02, 0.18, z, 0.004); box(g, c, 0.02, 0.1, 0.18, 0.09, 0.19, 0, 0.004);
  box(g, c, 0.31, 0.022, 0.25, -0.02, 0.37, 0, 0.01); const ch = new THREE.Mesh(new THREE.LatheGeometry([[0.022, 0.38], [0.036, 0.38], [0.036, 0.46], [0.044, 0.462], [0.044, 0.48], [0.024, 0.48], [0.022, 0.38]].map(p => new THREE.Vector2(...p)), 28), c); ch.position.x = -0.05; ch.castShadow = true; g.add(ch); rod(g, c, 0.03, 0.05, 'y', -0.22, 0.165, 0, 20); return {};
}
function cube(g, { color }) { const c = printed(color); box(g, c, 0.2, 0.2, 0.2, 0, 0.1, 0, 0.006); [['X', 0, 0.1, 0.101, 0, 0], ['Y', 0.101, 0.1, 0, 0, Math.PI / 2], ['Z', 0, 0.201, 0, -Math.PI / 2, 0]].forEach(([t, x, y, z, rx, ry]) => { const m = cut(g, 0.15, 0.15, x, y, z, (k, w) => { k.fillStyle = '#0d0e10'; k.font = `700 ${w * 0.95}px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(t, w / 2, w * 0.56); }, 700); m.rotation.set(rx, ry, 0); }); return {}; }

// ── Nuancier mural : la barre de couleurs de la vue Racks ───────────────────
const BAND = { hue: [0.03, 0.73], mono: [0.77, 0.97] };
function swatchScreen(o, s) { // 1000 × 170
  const c = o.c, k = c.canvas.width / 1000, bar = (m, stops) => { const [a, b] = BAND[m], g = c.createLinearGradient(a * 1000 * k, 0, b * 1000 * k, 0); stops.forEach((q, i) => g.addColorStop(i / (stops.length - 1), q)); o.r(a * 1000, 60, (b - a) * 1000, 80, 20, g, '#ffffff30'); };
  c.fillStyle = '#121417'; c.fillRect(0, 0, 9999, 9999); o.t(tl('NUANCIER'), 32, 31, 21, '#fff', 'left', 600); o.t(s?.zone ? (s.found > 1 ? tl`${s.found} bobines dans cette zone` : tl`${s.found} bobine dans cette zone`) : tl('Touche ou glisse pour choisir une zone de couleurs'), s?.zone ? 765 : 968, 31, 17, s?.zone ? AMBER : DIM, 'right', 400); if (s?.zone) { o.r(785, 9, 185, 42, 12, '#2a2e33', '#ffffff80'); o.t(tl('✕ Réinitialiser'), 877, 31, 21, '#fff', 'center', 600); }
  bar('hue', ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000']); bar('mono', ['#ffffff', '#808080', '#000000']);
  if (s?.zone) { const z = s.zone, [a, b] = BAND[z.mode], x = q => (a + (b - a) * q) * 1000; o.r(a * 1000, 60, (b - a) * 1000, 80, 20, 'rgba(0,0,0,.6)'); c.save(); c.beginPath(); c.rect(x(z.a) * k, 0, (x(z.b) - x(z.a)) * k, 9999); c.clip(); bar(z.mode, z.mode === 'hue' ? ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000'] : ['#ffffff', '#808080', '#000000']); c.restore(); o.r(x(z.a), 55, x(z.b) - x(z.a), 90, 14, null, '#fff'); for (const q of [z.a, z.b]) o.r(x(q) - 6, 84, 12, 32, 6, '#fff', '#111'); }
}
function swatch(g, { color, w }) {
  const W = +w || 8, H = W * 0.17, m = phys({ color, roughness: 0.5 }); box(g, M.black, W + 0.1, H + 0.1, 0.1, 0, 0, 0.09, 0.02); for (const s of [-1, 1]) { box(g, m, W + 0.36, 0.18, 0.2, 0, s * (H / 2 + 0.09), 0.12, 0.03); box(g, m, 0.18, H + 0.36, 0.2, s * (W / 2 + 0.09), 0, 0.12, 0.03); }
  const p = screen(g, W, H, 1000, 1.8, swatchScreen); p.position.z = 0.145; p.material.emissiveIntensity = 0.5; return { screen: p, sees: 'swatch' };
}

// rect : emprise au sol [x0, x1, z0, z1], bobine comprise. h : hauteur, bobine comprise. c : couleurs de départ. wall : accroché au mur
// ── Télé murale 16/9 : w = grand côté de l'image, portrait = tournée d'un quart de tour ; même écran que les portables (ecrans.js)
export const INCH = 0.22138, TV = [19, 100]; // grand côté pour un pouce de diagonale ; tailles possibles, en pouces
export const tvSize = o => { const L = Math.max(TV[0] * INCH, Math.min(TV[1] * INCH, +o.w || 55 * INCH)), S = L * 9 / 16; return o.portrait ? [S, L] : [L, S]; };
function tv(g, o) {
  const [W, H] = tvSize(o), q = Math.min(W, H) * 0.5, s = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  box(g, M.black, q, q, 0.15, 0, 0, 0.075, 0.02); box(g, phys({ color: o.color, roughness: 0.35, metalness: 0.5 }), W + 0.06, H + 0.06, 0.12, 0, 0, 0.2, 0.025); // fixation, puis dalle : 3 mm de bord
  s.position.z = 0.2645; g.add(s); return { screen: s, sees: 'dash', view: [W, H] };
}

// ── Bandeau LED mural : w = longueur ; portrait = vertical ──────────────────
function ledStrip(g, { w, portrait }) { if (portrait) g.rotation.z = Math.PI / 2; return { strip: strip(g, +w || 10, 0.15), sees: 'led' }; }
export const LED = [2, 40]; // longueurs possibles

export const GEAR = {
  scale: { name: 'TigerScale', build: tigerScale, rect: [-0.66, 0.66, -1.24, 0.95], h: 2.77, c: ['#0b57c4', '#1b1c1f'], names: [tl('Coque'), tl('Façade')], turn: -35 },
  podmini: { name: 'TigerPOD Mini', build: podMini, rect: [-0.66, 0.66, -1.02, 1.02], h: 2.55, c: ['#0b57c4'], names: [tl('Couleur')], turn: -45 },
  pod: { name: 'TigerPOD', build: pod, rect: [-0.7, 0.7, -1.32, 1.12], h: 2.26, c: ['#3a3d41'], names: [tl('Couleur')], turn: -45 },
  spool: { name: 'TigerSpool', build: tigerSpool, rect: o => o.hand === 'droite' ? [-0.36, 1.18, -1.02, 1.02] : [-1.18, 0.36, -1.02, 1.02], h: 2.14, c: ['#0b57c4', '#1b1c1f'], names: [tl('Coque'), tl('Socle')], turn: -20 },
  touch: { name: 'Tiger Touch', build: tigerTouch, rect: [-0.72, 0.72, -0.5, 0.34], h: 1.03, c: ['#e8e8e4'], names: [tl('Coque')], turn: -15 },
  mascotte: { ...MASCOTTE, h: 1.2, free: true, grow: [0.4, 4] }, // free : se pose aussi par terre et sur un rangement ; grow : tailles possibles
  nuancier: { name: tl('Nuancier'), build: swatch, wall: true, size: o => [(+o.w || 8) + 0.4, (+o.w || 8) * 0.17 + 0.4], c: ['#17181a'], names: [tl('Cadre')] },
  tv: { name: tl('Télé murale'), build: tv, wall: true, high: true, size: o => tvSize(o).map(v => v + 0.3), c: ['#17181a'], names: [tl('Cadre')] }, // high : peut monter plus haut et plus loin sur le mur
  led: { name: tl('Bandeau LED'), build: ledStrip, wall: true, high: true, thin: true, size: o => { const w = (+o.w || 10) + 0.1; return o.portrait ? [0.2, w] : [w, 0.2]; }, c: [], names: [] }, // thin : passe derrière ce qui est posé devant le mur
  ...PORTABLES,
  lampe: { name: tl('Lampe'), build: lamp, rect: [-0.65, 0.65, -0.65, 0.65], h: 4.1, c: ['#c8401f'], names: [tl('Couleur')], turn: 0 },
  tapis: { name: tl('Tapis de découpe'), build: cuttingMat, rect: [-1.52, 1.52, -1.07, 1.07], h: 0.2, c: ['#1d5a45'], names: [tl('Couleur')], turn: 0 },
  benchy: { name: 'Benchy', build: benchy, free: true, rect: [-0.32, 0.34, -0.18, 0.18], h: 0.5, c: ['#e06a1c'], names: [tl('Couleur')], turn: -30 },
  cube: { name: tl('Cube de calibration'), build: cube, free: true, rect: [-0.12, 0.12, -0.12, 0.12], h: 0.22, c: ['#c32222'], names: [tl('Couleur')], turn: 25 },
  ...DECORS, ...TEXTS,
};
export const PADS = { btt: { name: 'BIGTREETECH Pad 7', build: pad7, sees: 'machine' }, touch: { name: 'Tiger Touch', build: g => tigerTouch(g, { color: GEAR.touch.c[0] }), sees: 'printers' } }; // écrans ajoutés sur une imprimante qui a une place pour eux (pad)
export function buildGear(o) { const t = GEAR[o.type], g = new THREE.Group(), out = t.build(g, { ...o, color: o.color || t.c[0], color2: o.color2 || t.c[1] }); g.userData.gear = o.id; return { ...out, group: g }; }
export const onReset = b => b.u > 0.78 && b.u < 0.975 && b.v > 0.68; // le bouton « Réinitialiser » du nuancier
// zone touchée sur le nuancier : { mode, at } ou null
export const bandAt = u => { for (const [mode, [a, b]] of Object.entries(BAND)) if (u >= a - 0.012 && u <= b + 0.012) return { mode, at: Math.max(0, Math.min(1, (u - a) / (b - a))) }; return null; };
