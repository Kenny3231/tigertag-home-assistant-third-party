// AMS paramétrés, origine au centre de la base. Ajouter un modèle proche = ajouter une ligne dans AMS_TYPES.
import * as THREE from 'three';
import { M, phys, glass, glow, reg, box, rod, extr, rr, side, plate, cut as cutOut, text, FONT } from './parts.js';
import { tl } from './i18n.js';
import { CREALITY_AMS } from './marques/creality.js';
import { ELEGOO_AMS } from './marques/elegoo.js';
import { ANYCUBIC_AMS } from './marques/anycubic.js';
import { FLASHFORGE_AMS } from './marques/flashforge.js';
import { SNAPMAKER_AMS } from './marques/snapmaker.js';
import { PRUSA_AMS } from './marques/prusa.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// yl : hauteur du bas du couvercle ; yr : axe des rouleaux ; rows : bobines par rangée, de l'avant vers l'arrière
export const AMS_TYPES = {
  ams2:  { name: 'AMS 2 Pro', kind: 'caisse', W: 3.72, D: 2.80, H: 2.26, n: 4, yl: 1.14, yr: 0.2, tint: 0x2f3134, badge: 'AMS 2 PRO', smoke: [0x6b7175, 0.24] },
  ams1:  { name: 'AMS', kind: 'caisse', W: 3.68, D: 2.83, H: 2.24, n: 4, yl: 1.12, yr: 0.2, tint: 0x55585b, badge: 'AMS' },
  ht:    { name: 'AMS HT', kind: 'caisse', W: 1.14, D: 2.80, H: 2.45, n: 1, yl: 1.2, yr: 0.35, tint: 0x2a2c2f, display: true, smoke: [0xa9aeb1, 0.2] },
  sunlu: { name: 'AMS + SUNLU Heater', kind: 'caisse', W: 3.68, D: 2.83, H: 2.21, n: 4, yl: 1.08, yr: 0.2, tint: 0x55585b, badge: 'AMS', heater: true },
  lite:  { name: 'AMS lite', kind: 'lite', W: 3.97, D: 3.2, H: 3.6, n: 4 },
  p3:    { name: 'AMS 3P', kind: 'tour', W: 4.05, D: 5.05, H: 4.25, n: 7, rows: [4, 3], badge: 'AMS 3P' },
  h3:    { name: 'AMS 3H', kind: 'tour', W: 4.80, D: 5.62, H: 4.60, n: 9, rows: [5, 4], badge: 'AMS 3H' },
  ...CREALITY_AMS, ...ELEGOO_AMS, ...ANYCUBIC_AMS, ...FLASHFORGE_AMS, ...SNAPMAKER_AMS, ...PRUSA_AMS,
};
const cut = (...a) => { const m = cutOut(...a); m.material.alphaTest = 0.15; return m; };
const smoke = (c = 0x15181b, o = 0.34) => glass(c, o, 0.05);
export const PITCH = 0.86; // entre deux bobines

// Profil de couvercle (demi superellipse) extrudé dans la largeur : une coque fine et deux joues.
function lid(g, a, h, W, e, z, mat = smoke()) {
  const pt = (k, t) => { const c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** (2 / e) * (a - k), s ** (2 / e) * (h - k)]; };
  const arc = k => Array.from({ length: 49 }, (_, i) => new THREE.Vector2(...pt(k, Math.PI * Math.min(i / 48, 0.999999))));
  const skin = new THREE.Shape([...arc(0), ...arc(0.05).reverse()]), side = new THREE.Shape(arc(0));
  const put = m => { m.rotation.y = Math.PI / 2; };
  put(extr(g, mat, skin, W - 0.16, -W / 2 + 0.08, 0, z, 0));
  for (const q of [-1, 1]) put(extr(g, mat, side, 0.04, q * (W / 2 - 0.06) - 0.02, 0, z, 0));
}

// Couvercle bombé d'une caisse, charnière à l'arrière. Sert aussi à la boîte « couvercle d'AMS » de racks.js.
export function cover(top, { W, D, H, yl, smoke: s }) {
  lid(top, D / 2 - 0.06, H - yl, W, 2, D / 2 - 0.08, s && smoke(...s));
  for (const z of [0.0, D - 0.16]) box(top, M.black, W - 0.08, 0.07, 0.08, 0, 0.02, z, 0.02);
}

const AMBER = phys({ color: 0xc9721f, roughness: 0.45 }), MOTOR = phys({ color: 0x9a9da1, roughness: 0.5 });
function caisse(t, g) {
  const { W, D, H, n, yl, yr } = t, tub = phys({ color: t.tint, roughness: 0.4, normalMap: M.black.normalMap, normalScale: new THREE.Vector2(0.2, 0.2) });
  const slots = [], leds = [], f = D / 2, y0 = 0.1, h = yl - y0, y = y0 + h / 2, deep = 0.46;
  box(g, M.black, W - 0.16, 0.12, D - 0.16, 0, 0.06, 0, 0.04); box(g, tub, W, h, 0.14, 0, y, -f + 0.07, 0.06);
  for (const q of [-1, 1]) { box(g, tub, 0.12, h, D - 0.1, q * (W / 2 - 0.06), y, -0.05, 0.05); box(g, tub, t.display ? 0.14 : 0.24, h, 0.24, q * (W / 2 - (t.display ? 0.07 : 0.12)), y, f - 0.12, 0.1); }
  box(g, tub, W, 0.07, 0.34, 0, yl - 0.035, f - 0.17, 0.03); // rebord sous le couvercle
  rod(g, M.alu, 0.15, 0.07, 'y', 0, yl + 0.03, f - 0.1);
  if (t.display) { // façade pleine, afficheur en haut, nom en bas
    box(g, M.gloss, W - 0.22, h - 0.1, 0.1, 0, y - 0.03, f - 0.045, 0.02);
    plate(g, W - 0.26, h - 0.16, 0, y - 0.03, f + 0.008, (c, w, q) => {
      c.fillStyle = '#060708'; c.fillRect(0, 0, w, q); c.textAlign = 'center';
      [[tl('HR'), '27 %', 0.2], [tl('Temp.'), '45 °C', 0.52], [tl('Reste'), '05:12', 0.83]].forEach(([a, b, x]) => { c.fillStyle = '#8f999b'; c.font = `400 ${w * 0.062}px ${FONT}`; c.fillText(a, w * x, q * 0.13); c.fillStyle = '#f2f6f6'; c.font = `600 ${w * 0.115}px ${FONT}`; c.fillText(b, w * x, q * 0.24); });
      c.fillStyle = '#9ba0a3'; c.font = `600 ${w * 0.13}px ${FONT}`; c.fillText('AMS HT', w / 2, q * 0.78); c.font = `400 ${w * 0.08}px ${FONT}`; c.fillText('Bambu Lab', w / 2, q * 0.88);
    }, 400, { glow: 1.1 });
  } else { // façade fumée : derrière, un moteur et ses engrenages par bobine
    box(g, M.inner, W - 0.3, 0.05, deep, 0, y0 + 0.04, f - deep / 2, 0); box(g, M.inner, W - 0.3, 0.5, 0.04, 0, y0 + 0.27, f - deep, 0);
    box(g, glass(0x101214, 0.3), W - 0.46, h - 0.1, 0.03, 0, y - 0.03, f - 0.02, 0);
    cut(g, 1.5, 0.17, W / 2 - 1.1, yl - 0.18, f + 0.004, (c, w, q) => { c.clearRect(0, 0, w, q); c.fillStyle = '#eef1f2'; c.textBaseline = 'middle'; c.font = `600 ${q * 0.4}px ${FONT}`; c.textAlign = 'right'; const l = t.badge.length * q * 0.62; c.fillText('Bambu', w - l - q * 0.3, q * 0.28); c.fillText('Lab', w - l - q * 0.3, q * 0.72); c.font = `600 ${q * 0.92}px ${FONT}`; c.fillText(t.badge, w - 4, q * 0.54); });
  }
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * PITCH, led = glow(0xffffff, 2.5); leds.push(led);
    if (!t.display) {
      const m = rod(g, MOTOR, 0.17, 0.46, 'y', x, y0 + 0.33, f - 0.26); m.rotation.x = -0.12;
      box(g, M.black, 0.38, 0.3, 0.26, x, y0 + 0.68, f - 0.3, 0.05); box(g, AMBER, 0.24, 0.11, 0.05, x - 0.02, y0 + 0.62, f - 0.155, 0.02); rod(g, AMBER, 0.075, 0.1, 'x', x + 0.04, y0 + 0.75, f - 0.17, 18);
    }
    box(g, led, 0.12, 0.03, 0.02, x, yl - 0.04, f + 0.005, 0);
    for (const o of [-0.55, 0.55]) rod(g, M.rubber, 0.09, 0.66, 'x', x, yr, o - 0.12);
    const out = n > 1 ? 0.9 : 0;
    slots.push({ base: V(x, yr, -0.12), half: 0.55, rollers: 0.09, dir: 1, ptfe: 5,
      feed: [V(x, y0 + 0.86, f - 0.36), V(x, 0.42, f - 0.44), V(x * 0.7 + out * 0.3, 0.15, 0.4), V(out, 0.3, -f - 0.02)] });
  }
  const top = new THREE.Group(); top.position.set(0, yl, -f + 0.08); g.add(top);
  if (t.heater) { // capot plat chauffant SUNLU, à la place du couvercle d'origine
    const w = t.W - 0.05, h = H - yl, d = D - 0.05, sm = glass(0x202326, 0.42, 0.08);
    box(top, sm, w, 0.05, d, 0, h - 0.03, f - 0.08, 0.02); box(top, sm, w, h, 0.05, 0, h / 2, 0, 0.02); box(top, sm, w, h, 0.05, 0, h / 2, d - 0.05, 0.02);
    for (const q of [-1, 1]) box(top, sm, 0.05, h, d, q * (w / 2 - 0.03), h / 2, f - 0.08, 0.02);
    extr(top, M.gloss, rr(1.24, 0.58, 0.1), 0.03, 1.05, h - 0.38, d - 0.01, 0.005);
    plate(top, 1.1, 0.46, 1.05, h - 0.38, d + 0.027, (c, W2, H2) => { c.fillStyle = '#060708'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#dff1f2'; c.textAlign = 'center'; [['55 °C', 0.2], ['28 %', 0.5], ['PLA', 0.8]].forEach(([a, x]) => { c.font = `600 ${H2 * 0.2}px ${FONT}`; c.fillText(a, W2 * x, H2 * 0.27); c.strokeStyle = '#9fb0b1'; c.lineWidth = 2; c.strokeRect(W2 * x - H2 * 0.07, H2 * 0.78, H2 * 0.14, H2 * 0.14); }); c.font = `400 ${H2 * 0.17}px ${FONT}`; c.fillText('05:59:12', W2 / 2, H2 * 0.58); }, 400, { glow: 1.2 });
    cut(top, 0.92, 0.2, -1.2, h - 0.22, d - 0.018, (c, W2, H2) => { c.clearRect(0, 0, W2, H2); text('SUNLU', H2 * 0.98, '#62c81e')(c, W2, H2); });
    for (const x of [-0.75, 0.75]) rod(top, M.inner, 0.42, 0.06, 'z', x, h * 0.5, 0.05);
  } else cover(top, { ...t, W: W - 0.16 });
  return { slots, leds, pivot: { obj: top, axis: 'x', open: -1.25 } };
}

function lite(t, g) { // pied sombre, bras courbe clair, deux bobines basses devant, deux hautes derrière, moteurs par paires
  const grey = phys({ color: 0x4d5054, roughness: 0.45 }), pale = phys({ color: 0xd3d6d8, roughness: 0.4 }), yellow = phys({ color: 0xe9b80c, roughness: 0.4 }), slots = [], leds = [];
  const low = V(0, 1.1, 0.55), high = V(0, 2.62, -0.75), r = 0.42, d = new THREE.Vector2(low.z - high.z, low.y - high.y).normalize(), ang = Math.atan2(d.y, d.x);
  const arm = new THREE.Shape(); arm.absarc(low.z, low.y, r, ang - Math.PI / 2, ang + Math.PI / 2); arm.absarc(high.z, high.y, r, ang + Math.PI / 2, ang + Math.PI * 1.5); side(g, pale, arm, 0.38, 0, 0.12);
  side(g, grey, [[-0.42, 1.95], [-0.05, 1.6], [-0.62, 0.42], [-0.45, 0.2], [1.05, 0.12], [1.05, 0], [-1.35, 0], [-1.35, 0.1]], 0.46, 0, 0.03);
  for (const z of [0.92, -1.2]) box(g, grey, z > 0 ? 0.9 : 1.3, 0.1, 0.3, 0, 0.05, z, 0.04);
  [[-1, 0], [-1, 1], [1, 0], [1, 1]].forEach(([q, up], i) => {
    const c = up ? V(q * 0.62, high.y, high.z) : V(q * 0.62, low.y, low.z), fx = q * (up ? 0.72 : 0.42);
    rod(g, pale, 0.24, 0.95, 'x', q * 0.56, c.y, c.z);
    const cone = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.33, 0.16, 6), pale)); cone.rotation.z = -q * Math.PI / 2; cone.position.set(q * 1.09, c.y, c.z); g.add(cone); rod(g, grey, 0.1, 0.08, 'x', q * 1.18, c.y, c.z, 20);
    rod(g, grey, 0.2, 0.84, 'y', fx, 2.68, 0.45); rod(g, M.black, 0.17, 0.02, 'y', fx, 3.105, 0.45); // moteur, puis bloc d'avance devant
    rod(g, grey, 0.15, 0.4, 'y', fx, 2.46, 0.72); rod(g, yellow, 0.075, 0.14, 'y', fx, 2.73, 0.72, 18); rod(g, yellow, 0.085, 0.07, 'z', fx, 2.54, 0.89, 18);
    const led = glow(0xffffff, 2.5); leds.push(led); box(g, led, 0.1, 0.03, 0.02, fx, 2.96, 0.645, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, dir: up ? 1 : -1, ptfe: 3, feed: [V(fx, 2.2, 0.76), V(fx, 2.86, 0.72), V(fx, 3.05, 0.71)] });
  });
  rod(g, pale, 0.17, 0.62, 'y', 0, 2.72, 0.42); const neck = rod(g, pale, 0.15, 0.95, 'z', 0, 2.62, -0.05); neck.rotation.x = 0.1; rod(g, grey, 0.09, 0.6, 'x', 0, 2.6, 0.45);
  return { slots, leds, direct: true };
}

// AMS 3P / 3H : col vitré posé sur l'imprimante, bac et couvercle penchés vers l'avant. Contours relevés sur le profil officiel, u : avant → arrière, v : bas → haut.
function tour(t, g) {
  const { W, D, H, rows } = t, y0 = 0.3, P = (u, v) => [D * (0.5 - (u + 0.01) / 1.04), y0 + v * (H - y0)], tub = phys({ color: 0x141517, roughness: 0.4 }), slots = [], leds = [], dark = glass(0x15181b, 0.4, 0.05);
  const path = (S, k, ...q) => { S.moveTo(...P(...k)); for (const c of q) if (c.length === 2) S.lineTo(...P(...c)); else S.bezierCurveTo(...P(...c.slice(0, 2)), ...P(...c.slice(2, 4)), ...P(...c.slice(4))); return S; };
  const F = [-0.01, 0.505], R = [1.03, 0.75], back = [1.03, 0.64, 0.95, 0.56, 0.945, 0.45];
  // panneau courbe : la courbe décalée de e vers l'intérieur, extrudée dans la largeur
  const skin = (p, mat, w, e, z, y, ...a) => { const o = path(new THREE.Path(), ...a).getPoints(14).filter((q, i, l) => !i || q.distanceTo(l[i - 1]) > 1e-4), n = o.map((q, i) => { const d = (o[i + 1] || q).clone().sub(o[i - 1] || q).normalize(); return new THREE.Vector2(q.x - d.y * e, q.y + d.x * e); }); const m = side(p, mat, new THREE.Shape([...o, ...n.reverse()]), w, 0, 0.004); m.position.y = -y; m.position.z = -z; return m; };
  for (const q of [-1, 1]) { // flancs du col et du bac, d'une pièce
    const s = path(new THREE.Shape(), [0.015, 0], [0.015, 0.4], F, R, back, [0.985, 0]); s.holes.push(path(new THREE.Path(), [0.1, 0.045], [0.86, 0.045], [0.87, 0.07], [0.8, 0.33], [0.77, 0.35], [0.12, 0.27], [0.09, 0.25], [0.09, 0.06]));
    side(g, tub, s, 0.09, q * (W / 2 - 0.045), 0.025); box(g, dark, 0.03, 0.32 * (H - y0), D * 0.76, q * (W / 2 - 0.06), y0 + 0.19 * (H - y0), 0.02, 0);
  }
  skin(g, tub, W - 0.1, 0.05, 0, 0, R, back, [0.985, 0]); skin(g, tub, W - 0.14, 0.05, 0, 0, [0.02, 0.4], [0.06, 0.31, 0.2, 0.3, 0.35, 0.3], [0.6, 0.33, 0.8, 0.4, 0.945, 0.46]);
  const zf = P(0.012, 0)[0], hf = 0.5 * (H - y0), fr = rr(W - 0.1, hf, 0.05); fr.holes.push(rr(W - 0.62, hf * 0.56, 0.1, THREE.Path)); extr(g, tub, fr, 0.05, 0, y0 + hf / 2, zf - 0.05, 0.015); box(g, dark, W - 0.6, hf * 0.58, 0.02, 0, y0 + hf / 2, zf - 0.03, 0);
  cut(g, 0.8, 0.13, W / 2 - 0.62, y0 + hf * 0.9, zf + 0.018, (c, w, h) => { c.clearRect(0, 0, w, h); text(t.badge, h * 0.95, '#dfe3e6')(c, w, h); });
  // au milieu, entre les deux rangées : les entraînements et leurs leviers orange
  const mid = y0 + 0.6 * (H - y0); box(g, tub, W - 0.3, 0.62, 0.24, 0, mid - 0.05, -0.05, 0.08);
  rows.forEach((n, r) => {
    const z = P(r ? 0.77 : 0.2485, 0)[0], y = y0 + (r ? 0.712 : 0.592) * (H - y0) - 0.94, k = r ? 1 : -1;
    for (const o of [-0.55, 0.55]) box(g, tub, W - 0.2, 0.1, 0.12, 0, y - 0.1, z + o, 0.02);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * PITCH, led = glow(0xffffff, 2.5), tool = r ? 2 * i + 1 : 2 * i, dx = tool - (t.n - 1) / 2; leds.push(led);
      for (const o of [-0.55, 0.55]) rod(g, M.rubber, 0.09, 0.66, 'x', x, y, z + o);
      const lever = rod(g, AMBER, 0.06, 0.3, 'y', x + 0.12, mid + 0.34, -0.05 - k * 0.1, 18); lever.rotation.x = -k * 0.35; box(g, led, 0.1, 0.03, 0.02, x, mid + 0.18, 0.075, 0).position.y += r ? 0.06 : -0.02;
      // le numéro d'outil alterne avant / arrière pour que les tubes ne se croisent pas ; rangée avant : le fil sort par l'arrière de la bobine
      slots.push({ base: V(x, y, z), half: 0.55, rollers: 0.09, dir: k, back: !r, ptfe: 3, tool, feed: [V(x, mid, -0.05 - k * 0.1), V(x, y0 + 0.27 * (H - y0), -0.05 - k * 0.08), V((x + dx * 0.4) / 2, y0 + 0.2 * (H - y0), D * 0.2)] });
    }
  });
  const [rz, ry] = P(...R), top = new THREE.Group(); top.position.set(0, ry, rz); g.add(top); // charnière à l'arrière
  const arc = [F, [-0.01, 0.7, 0.07, 0.86, 0.2, 0.9], [0.72, 0.995], [0.9, 1.03, 1.03, 0.88, 1.03, 0.75]], mat = smoke();
  skin(top, mat, W - 0.14, -0.045, rz, ry, ...arc);
  for (const q of [-1, 1]) { const m = side(top, mat, path(new THREE.Shape(), ...arc), 0.045, q * (W / 2 - 0.04), 0.004); m.position.y = -ry; m.position.z = -rz; }
  const [az, ay] = P(...F), len = Math.hypot(az - rz, ay - ry); for (const q of [-1, 1]) { const m = box(top, M.black, 0.1, 0.08, len, q * (W / 2 - 0.02), (ay - ry) / 2, (az - rz) / 2, 0.03); m.rotation.x = Math.atan2(ry - ay, az - rz); }
  box(top, M.black, W - 0.06, 0.07, 0.08, 0, ay - ry + 0.02, az - rz - 0.02, 0.03); box(top, M.black, W * 0.45, 0.1, 0.1, 0, ay - ry, az - rz + 0.03, 0.04);
  return { slots, leds, tools: true, pivot: { obj: top, axis: 'x', open: -0.95 } };
}

export function buildAms(type) {
  const t = AMS_TYPES[type], group = new THREE.Group(), r = (t.build || { caisse, lite, tour }[t.kind])(t, group);
  console.assert(r.slots.length === t.n, type, 'nombre de bobines');
  return { group, t, ...r };
}
