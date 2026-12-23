// Snapmaker U1 et ses quatre porte-bobines. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, glow, box, rod, cut, FONT } from '../parts.js';
import { V, Y0, metal, paint, frame, shell, door, screen, coreXY, hub } from './base.js';
import { tl } from '../i18n.js';

export const SNAPMAKER = { u1: { name: 'U1', W: 4.20, D: 4.99, H: 4.48, bed: 2.8, tools: 4, ams: ['rack_u1'] } };
// vol : volumes occupés [x0, x1, z0, z1, bas, haut], comme solids() dans layout.js
export const SNAPMAKER_AMS = { rack_u1: { name: tl('Porte-bobines latéraux'), kind: 'fixe', W: 5.84, D: 4.99, H: 2.85, n: 4, vol: [[-2.95, -2.1, -2.5, 1.35, 0.42, 4.55], [2.1, 2.95, -2.5, 1.35, 0.42, 4.55], [-1.4, 1.4, -2.5, -1, 4.6, 7.4]] } };
const X = i => (i - 1.5) * 0.66;

SNAPMAKER.u1.build = (t, g) => { // coque blanche, dessus ouvert, quatre têtes noires debout au fond
  const { W, D } = t, f = 0.08, H = t.H + Y0 - f, top = f + H, hd = D / 2, white = paint(0xeeefef, 0.38), dw = 3.16, dh = 3.3, dy = f + 0.22 + dh / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.16, f, 'y', x * (W / 2 - 0.45), f / 2, z * (hd - 0.45));
  shell(g, { W, H, D, y0: f, r: 0.26, n: 8, bevel: 0.1, door: [dw - 0.06, dh - 0.06, 0.06, dy], mat: white });
  const rim = frame(g, metal(0x9b9ea1, 0.5, 0.45), { w: W - 0.06, h: D - 0.06, r: 0.26, hole: [W - 0.66, D - 0.8, 0.16, 0, 0], depth: 0.06, z: 0, y: 0, bevel: 0.03 }); rim.rotation.x = -Math.PI / 2; rim.position.set(0, top - 0.02, 0);
  door(g, { w: dw, h: dh, r: 0.06, y: dy, z: hd + 0.004, rim: 0.14, tint: 0.26 }); box(g, M.black, 0.16, 0.72, 0.12, dw / 2 - 0.02, dy + 0.05, hd + 0.08, 0.05);
  cut(g, 1.25, 0.24, -W / 2 + 1.0, top - 0.44, hd + 0.004, (c, w, h) => { c.fillStyle = '#3d4044'; c.font = `700 ${h * 0.84}px ${FONT}`; c.textBaseline = 'middle'; c.fillText('snapmaker', 2, h * 0.5); }, 300);
  const o = coreXY(g, { ...t, H, y0: f, drop: 0.95, rail: metal(0x55585c, 0.8, 0.3), wall: metal(0x2a2c2f, 0.2, 0.6), sheet: metal(0x8a8279, 0.3, 0.6),
    head: { w: 0.56, h: 1.0, d: 0.5, y: 0.1, r: 0.12, mat: white, draw: (c, w, h) => { c.fillStyle = '#f39a1e'; c.beginPath(); c.arc(w / 2, h * 0.6, w * 0.24, 0, 7); c.fill(); c.strokeStyle = '#c9ccce'; c.lineWidth = w * 0.05; c.stroke(); c.fillStyle = '#6a6d71'; c.font = `600 ${w * 0.13}px ${FONT}`; c.textAlign = 'center'; c.fillText('snapmaker', w / 2, h * 0.22); } } });
  box(g, M.black, 3.0, 0.5, 0.2, 0, top - 0.5, -hd + 0.34, 0.03);
  const face = (c, w, h) => { c.fillStyle = '#e8b31c'; c.fillRect(w * 0.04, h * 0.05, w * 0.05, h * 0.9); c.beginPath(); c.moveTo(w * 0.42, h * 0.72); c.lineTo(w * 0.56, h * 0.6); c.lineTo(w * 0.7, h * 0.72); c.fill(); c.fillStyle = '#c9ccce'; c.fillRect(w * 0.45, h * 0.24, w * 0.12, h * 0.05); };
  for (let i = 0; i < 4; i++) { const y = o.gy + 0.05, z = -hd + 0.84, d = new THREE.Group(); d.position.set(X(i), y, z); g.add(d); box(d, M.black, 0.5, 1.3, 0.5, 0, 0.42, 0, 0.04); box(d, M.alu, 0.14, 0.2, 0.14, 0, -0.3, 0, 0.02); cut(d, 0.44, 1.1, 0, 0.44, 0.254, face, 200); o.docks.push({ obj: d, at: V(X(i), y + 1.05, z) }); }
  o.screen = screen(g, { x: 1.18, y: top - 0.52, z: hd - 0.03, k: 0.78 }); return o;
};
SNAPMAKER_AMS.rack_u1.build = (t, g) => { // deux bobines par flanc, décalées, et un entraîneur derrière elles
  const hw = 2.1, top = Y0 + 4.48, white = paint(0xeeefef, 0.38), slots = [], leds = [];
  for (const q of [-1, 1]) { box(g, white, 0.5, 0.8, 0.55, q * (hw + 0.28), 2.3, -2.02, 0.06); box(g, M.black, 0.3, 0.3, 0.3, q * (hw + 0.1), 2.3, -1.7, 0.03); }
  [[-1, 1], [-1, 0], [1, 0], [1, 1]].forEach(([q, up], i) => {
    const c = V(q * (hw + 0.38), up ? 3.5 : 1.46, up ? -0.95 : 0.3), x = X(i), y = 2.3 + (up ? 0.16 : -0.16), led = glow(0xffffff, 2.5); leds.push(led);
    hub(g, white, q, c.x, c.y, c.z); rod(g, white, 0.34, 0.1, 'x', q * (hw + 0.05), c.y, c.z); box(g, led, 0.02, 0.05, 0.05, q * (hw + 0.535), y, -1.9, 0);
    slots.push({ base: c, half: 0, rollers: 0, hub: true, back: true, dir: up ? -1 : 1, ptfe: 3, tool: i, feed: [V(q * (hw + 0.28), y, -1.72), V(q * (hw + 0.28), y + 0.1, -2.32), V(q * (hw + 0.02), top - 0.5, -2.62), V(x * 1.1, top + 0.4, -2.42), V(x, top + 1.9, -2.2), V(x, top + 2.6, -1.85), V(x, top + 1.7, -1.6)] });
  });
  return { slots, leds, tools: true };
};
