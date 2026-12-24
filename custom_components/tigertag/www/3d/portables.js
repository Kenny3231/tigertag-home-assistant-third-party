// Portables : MacBook (Air, Pro, Neo) et Asus 17 pouces (ROG Strix, TUF, Vivobook). 1 unité = 100 mm.
// Un seul constructeur paramétré par fiche (dimensions officielles, coque, clavier, ports, logo). Tout est généré : géométrie + canvas.
// Repère : posé sur y = 0, clavier côté +z, centré en x, écran ouvert à ~110°.
import * as THREE from 'three';
import * as T from './textures.js';
import { phys, M, rr, reg, rep, FONT } from './parts.js';
import { tl } from './i18n.js';

const OPEN = 20 * Math.PI / 180; // inclinaison de l'écran au-delà de la verticale (110° d'ouverture)
const hex = c => '#' + new THREE.Color(c).getHexString();
const lum = c => { const k = new THREE.Color(c); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b; };
const tex = (w, h, fn, srgb) => T.label(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), fn, srgb);
const rect = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } };

// ── Fiches ──────────────────────────────────────────────────────────────────
// W × D × H : largeur, profondeur, épaisseur fermée (devant) en unités ; lt : épaisseur du capot ; ft : pieds ; rise : bosse arrière (Asus)
// diag + res : diagonale (pouces) et définition ou format ; bez : bord haut ; notch : bande de l'encoche / de l'îlot ; kz : début du clavier depuis l'arrière
// ports : [type, distance depuis l'avant] par flanc
const MAC = { brand: 'apple', mac: true, ft: 0.004, rc: 0.1, b: 0.012, kgap: 0.012, keyCol: '#0b0b0c' };
const ASUS = { mac: false, ft: 0.012, rc: 0.045, b: 0.012, kgap: 0.016, keyCol: '#1f2124' };
const SPECS = {
  air13: { ...MAC, name: 'MacBook Air 13"', c: '#a5b9cf', W: 3.041, D: 2.15, H: 0.113, lt: 0.042, diag: 13.6, res: [2560, 1664], bez: 0.062, notch: 0.055, pitch: 0.183, kh: 0.01, kz: 0.15, tp: [1.2, 0.76], tpm: 0.09, spk: 0,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92]], R: [['jack', 0.9]] } },
  air15: { ...MAC, name: 'MacBook Air 15"', c: '#2e3642', W: 3.404, D: 2.376, H: 0.115, lt: 0.042, diag: 15.3, res: [2880, 1864], bez: 0.065, notch: 0.055, pitch: 0.183, kh: 0.01, kz: 0.15, tp: [1.32, 0.84], tpm: 0.1, spk: 1,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92]], R: [['jack', 1.0]] } },
  pro14: { ...MAC, name: 'MacBook Pro 14"', c: '#34353a', W: 3.126, D: 2.212, H: 0.155, lt: 0.062, diag: 14.2, res: [3024, 1964], bez: 0.055, notch: 0.058, pitch: 0.19, kh: 0.013, kz: 0.16, tp: [1.3, 0.82], tpm: 0.1, spk: 1,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92], ['jack', 1.25]], R: [['sd', 0.4], ['usbc', 0.75], ['hdmi', 1.15]] } },
  pro16: { ...MAC, name: 'MacBook Pro 16"', c: '#dcdde0', W: 3.557, D: 2.481, H: 0.168, lt: 0.066, diag: 16.2, res: [3456, 2234], bez: 0.058, notch: 0.058, pitch: 0.19, kh: 0.013, kz: 0.17, tp: [1.62, 1.0], tpm: 0.11, spk: 1,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92], ['jack', 1.25]], R: [['sd', 0.4], ['usbc', 0.75], ['hdmi', 1.15]] } },
  pro14o: { ...MAC, name: 'MacBook Pro 14" PROLED', c: '#34353a', W: 3.108, D: 2.163, H: 0.15, lt: 0.05, diag: 14.2, res: [3024, 1986], bez: 0.05, notch: 0.12, island: true, glowLogo: true, pitch: 0.19, kh: 0.013, kz: 0.16, tp: [1.3, 0.8], tpm: 0.1, spk: 1,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92], ['jack', 1.25]], R: [['sd', 0.4], ['usbc', 0.75], ['hdmi', 1.1]] } },
  pro16o: { ...MAC, name: 'MacBook Pro 16" PROLED', c: '#dcdde0', W: 3.555, D: 2.442, H: 0.16, lt: 0.052, diag: 16.3, res: [3472, 2266], bez: 0.05, notch: 0.12, island: true, glowLogo: true, pitch: 0.19, kh: 0.013, kz: 0.17, tp: [1.62, 0.98], tpm: 0.11, spk: 1,
    ports: { L: [['magsafe', 0.3], ['usbc', 0.62], ['usbc', 0.92], ['jack', 1.25]], R: [['sd', 0.4], ['usbc', 0.75], ['hdmi', 1.15]] } },
  neo: { ...MAC, name: 'MacBook Neo', c: '#4d5a8f', W: 2.975, D: 2.064, H: 0.127, lt: 0.045, diag: 13.0, res: [2408, 1506], bez: 0.08, notch: 0, cam: true, pitch: 0.18, kh: 0.012, kz: 0.14, tp: [1.12, 0.72], tpm: 0.09, spk: 0,
    ports: { L: [['usbc', 0.5], ['usbc', 0.85]], R: [['jack', 0.85]] } },
  rogstrix17: { ...ASUS, name: 'ROG Strix G17', brand: 'rog', c: '#3c3f44', W: 3.95, D: 2.82, H: 0.234, rise: 0.074, lt: 0.08, diag: 17.3, res: [16, 9], bez: 0.065, chin: 0.22, notch: 0, cam: true, pitch: 0.183, kh: 0.028, kz: 0.2, tp: [1.28, 0.8], tpm: 0.16, spk: 0, glow: 1.7, bar: true, power: true, vents: true,
    ports: { L: [['rj45', 0.5], ['hdmi', 1.0], ['usbc', 1.45], ['jack', 1.85]], R: [['usba', 0.5], ['usba', 0.95], ['usba', 1.4]] } },
  tuf17: { ...ASUS, name: 'TUF Gaming A17', brand: 'tuf', c: '#4b4f54', W: 3.95, D: 2.64, H: 0.229, rise: 0.025, lt: 0.075, diag: 17.3, res: [16, 9], bez: 0.07, chin: 0.2, notch: 0, cam: true, pitch: 0.183, kh: 0.028, kz: 0.14, tp: [1.25, 0.8], tpm: 0.15, spk: 0, glow: 1.3, power: true, vents: true,
    ports: { L: [['dc', 0.4], ['rj45', 0.85], ['hdmi', 1.3], ['usbc', 1.75]], R: [['jack', 0.45], ['usba', 0.9], ['usba', 1.35]] } },
  vivobook17: { ...ASUS, name: 'Vivobook 17', brand: 'vivo', c: '#b9bdc2', W: 3.993, D: 2.543, H: 0.199, lt: 0.065, ft: 0.008, diag: 17.3, res: [16, 9], bez: 0.075, chin: 0.17, notch: 0, cam: true, pitch: 0.19, kh: 0.026, kz: 0.1, tp: [1.1, 0.7], tpm: 0.12, spk: 0, glow: 0.5, rc: 0.06, keyCol: '#2a2c30',
    ports: { L: [['dc', 0.4], ['hdmi', 0.85], ['usba', 1.3], ['usbc', 1.75]], R: [['jack', 0.5], ['usba', 0.95]] } },
};

// dérive les cotes : dalle, capot, charnière
function prep(S) {
  const z = { ...S, rise: S.rise || 0 }, k = S.diag * 0.254 / Math.hypot(S.res[0], S.res[1]);
  z.wd = S.res[0] * k; z.hd = S.res[1] * k;
  z.bh = S.H - S.lt - S.ft - z.rise;
  z.Ld = S.mac ? S.D - 0.025 : z.hd + S.bez + S.chin;
  z.chin = z.Ld - z.hd - S.bez;
  const top = zz => S.ft + z.bh + z.rise * (0.5 - zz / S.D);
  if (S.mac) { z.zh = -S.D / 2 + S.lt / 2 + 0.004; z.yh = S.ft + z.bh + S.lt / 2; z.y0 = 0; z.hr = S.lt * 0.55; }
  else { z.zh = S.D / 2 - z.Ld - 0.02; z.hr = 0.04; z.yh = top(z.zh) + 0.025; z.y0 = 0.012; }
  return z;
}
function lidBox(z) { // coins du capot incliné dans le repère du portable
  const c = Math.cos(-OPEN), s = Math.sin(-OPEN); let zmin = 1e9, ymax = -1e9;
  for (const y of [z.y0, z.y0 + z.Ld]) for (const q of [-z.lt / 2, z.lt / 2]) { zmin = Math.min(zmin, y * s + q * c + z.zh); ymax = Math.max(ymax, y * c - q * s + z.yh); }
  return { zmin, ymax };
}

// ── Géométrie ───────────────────────────────────────────────────────────────
// dalle à coins ronds et arêtes biseautées : y de 0 à h ; rise : le dessus monte vers l'arrière
function slab(w, d, h, rc, b, rise = 0) {
  const g = new THREE.ExtrudeGeometry(rr(w - 2 * b, d - 2 * b, Math.max(rc - b, 0.005)), { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
  if (rise) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h / 2) p.setY(i, p.getY(i) + rise * (0.5 - p.getZ(i) / d)); g.computeVertexNormals(); }
  return g;
}
function lidSlab(w, h, t, rc, b) { // capot : plan dans xy, épaisseur centrée sur z = 0
  const g = new THREE.ExtrudeGeometry(rr(w - 2 * b, h - 2 * b, Math.max(rc - b, 0.005)), { depth: t - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -t / 2 + b); return g;
}
function merge(list) { // concatène des géométries (position, normale, uv)
  const A = { position: [], normal: [], uv: [] };
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; for (const k in A) A[k].push(...g.attributes[k].array); }
  const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], k === 'uv' ? 2 : 3)); return g;
}
// touches : troncs de pyramide, dessus mappé sur sa case de l'atlas, flancs sur la case pleine
function keysGeo(keys, kh, cell, A) {
  const P = [], N = [], UV = [], V = (x, y, z) => new THREE.Vector3(x, y, z), solid = cell(keys.length);
  const quad = (a, b, c, d, uv) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const i of [0, 1, 2, 0, 2, 3]) { const q = [a, b, c, d][i]; P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); UV.push(...uv[i]); } };
  keys.forEach((k, i) => {
    const x0 = k.x - k.w / 2, x1 = k.x + k.w / 2, z0 = k.z - k.d / 2, z1 = k.z + k.d / 2, t = Math.min(0.012, k.w * 0.1, k.d * 0.2), y = k.h || kh;
    const B = [V(x0, 0, z0), V(x1, 0, z0), V(x1, 0, z1), V(x0, 0, z1)], Tt = [V(x0 + t, y, z0 + t), V(x1 - t, y, z0 + t), V(x1 - t, y, z1 - t), V(x0 + t, y, z1 - t)];
    const c = cell(i), s = [solid.u, solid.v];
    quad(Tt[0], Tt[3], Tt[2], Tt[1], [[c.u0, c.v0], [c.u0, c.v1], [c.u1, c.v1], [c.u1, c.v0]]); // dessus : arrière en haut de la case
    const f = [[s, s, s, s]][0];
    quad(B[3], B[2], Tt[2], Tt[3], f); quad(B[2], B[1], Tt[1], Tt[2], f); quad(B[1], B[0], Tt[0], Tt[1], f); quad(B[0], B[3], Tt[3], Tt[0], f);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return g;
}

// ── Clavier ─────────────────────────────────────────────────────────────────
const sp = s => s.split(' ').map(t => { const [l, w] = t.split(':'); return [l, +w || 1]; });
const FN = 'F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12', MID = [
  '` 1 2 3 4 5 6 7 8 9 0 - = bks:2', 'tab:1.5 q w e r t y u i o p [ ] \\:1.5', "caps:1.75 a s d f g h j k l ; ' ret:2.25"];
const ROWS = {
  mac: [`esc:1.5 ${FN} tid:1.5`, ...MID, 'shl:2.25 z x c v b n m , . / shr:2.75', 'fn ctl opt cmd:1.25 spc:5.5 cmd:1.25 opt < ud >'].map(sp),
  pc: [`esc:1.5 ${FN} del:1.5`, ...MID, 'shl:2.25 z x c v b n m , . / shr:1.75 ^', 'ctl:1.25 fn win alt:1.25 spc:5.5 alt ctl < v >'].map(sp),
};
const NUM = ['prt ins del pgu', 'num / * -', '7 8 9 +', '4 5 6', '1 2 3 ent', '0:2 .'].map(sp);
const LEG = { esc: 'esc', bks: 'delete', ret: 'return', caps: 'caps lock', shl: 'shift', shr: 'shift', ctl: 'control', opt: 'option', cmd: 'command', fn: 'fn', tab: 'tab', del: 'del', win: 'win', alt: 'alt', num: 'num', ent: 'enter', prt: 'prt', ins: 'ins', pgu: 'pg', spc: '', tid: '' };
function layout(S) {
  const p = S.pitch, g = S.kgap, rows = ROWS[S.mac ? 'mac' : 'pc'], rowH = S.mac ? [1, 1, 1, 1, 1, 1] : [0.78, 1, 1, 1, 1, 1];
  const zr = []; let z = -S.D / 2 + S.kz; for (const h of rowH) { zr.push(z); z += h * p; }
  const full = S.mac ? 15 : 19.4, x0 = -full * p / 2, keys = [], mainCx = x0 + 7.5 * p;
  const put = (l, u, r, w, o = {}) => {
    const rs = o.rs || 1, za = zr[r] + (o.half === 2 ? rowH[r] * p / 2 : 0), zb = o.half === 1 ? zr[r] + rowH[r] * p / 2 : zr[r + rs - 1] + rowH[r + rs - 1] * p;
    keys.push({ l, x: x0 + (u + w / 2) * p, z: (za + zb) / 2, w: w * p - g, d: zb - za - g, ...(o.h ? { h: o.h } : {}) });
  };
  rows.forEach((row, r) => { let u = 0; for (const [l, w] of row) { if (l === 'ud') { put('^', u, r, w, { half: 1 }); put('v', u, r, w, { half: 2 }); } else put(l, u, r, w); u += w; } });
  if (!S.mac) NUM.forEach((row, r) => { let u = 15.4; for (const [l, w] of row) { put(l, u, r, w, l === '+' || l === 'ent' ? { rs: 2 } : {}); u += w; } });
  const xs = keys.map(k => [k.x - k.w / 2, k.x + k.w / 2]);
  return { keys, mainCx, x0: Math.min(...xs.map(a => a[0])), x1: Math.max(...xs.map(a => a[1])), z0: zr[0], z1: z, cx: x0 + full * p / 2 };
}
// atlas des légendes : cases 128 × 64, la dernière est pleine (flancs)
function atlas(L, S, emit) {
  const cw = 128, ch = 64, cols = 8, n = L.keys.length + 1, rows = Math.ceil(n / 8), Wt = cw * cols, Ht = ch * rows;
  const cell = i => { const cx = i % cols, cy = Math.floor(i / cols), e = 1.2; return { u0: (cx * cw + e) / Wt, u1: ((cx + 1) * cw - e) / Wt, v0: 1 - (cy * ch + e) / Ht, v1: 1 - ((cy + 1) * ch - e) / Ht, u: (cx + 0.5) * cw / Wt, v: 1 - (cy + 0.5) * ch / Ht }; };
  const t = tex(Wt, Ht, c => {
    c.fillStyle = emit ? '#000' : S.keyCol; c.fillRect(0, 0, Wt, Ht); c.textBaseline = 'middle'; c.textAlign = 'center';
    L.keys.forEach((k, i) => {
      const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch, ka = k.w / k.d, sx = 2 / ka, l = k.l; if (S.mac && emit) return;
      c.save(); c.translate(cx + cw / 2, cy + ch / 2); c.scale(sx, 1);
      c.fillStyle = emit ? `hsl(${S.brand === 'rog' ? 170 + 130 * (k.x - L.x0) / (L.x1 - L.x0) : S.brand === 'tuf' ? 25 : 200},${S.brand === 'vivo' ? 0 : 100}%,${S.brand === 'vivo' ? 90 : 62}%)` : S.mac ? '#e9e9ea' : '#d6d8da';
      if ('<>^v'.includes(l) && l.length === 1) { c.beginPath(); const a = { '<': Math.PI, '>': 0, '^': -Math.PI / 2, 'v': Math.PI / 2 }[l]; c.rotate(a); c.moveTo(14, 0); c.lineTo(-9, -11 / sx * 0.9 - 2); c.lineTo(-9, 11 / sx * 0.9 + 2); c.closePath(); c.fill(); }
      else if (LEG[l] !== undefined) { const m = LEG[l]; if (m) { c.font = `600 ${S.mac ? 16 : 17}px ${FONT}`; c.textAlign = S.mac && k.w > S.pitch * 1.2 ? 'left' : 'center'; c.fillText(m, S.mac && k.w > S.pitch * 1.2 ? -cw / 2 / sx + 10 : 0, S.mac && k.w > S.pitch * 1.2 ? 14 : 0); c.textAlign = 'center'; } }
      else { c.font = `600 ${l.length > 1 ? 24 : 30}px ${FONT}`; c.fillText(l.toUpperCase(), 0, 2); }
      c.restore();
    });
  });
  return { tex: t, cell };
}

// ── Dessus du clavier : coque, caisson du clavier, pavé tactile, haut-parleurs, aérations ───────
function deckTex(S, L, cs, dw, dd) {
  const k = 380, X = x => (x + dw / 2) * k, Z = z => (z + dd / 2) * k, dark = lum(cs) < 0.25;
  return tex(dw * k, dd * k, c => {
    c.fillStyle = cs; c.fillRect(0, 0, dw * k, dd * k);
    const m = S.mac ? 0.014 : 0.02; rect(c, X(L.x0 - m), Z(L.z0 - m), (L.x1 - L.x0 + 2 * m) * k, (L.z1 - L.z0 + 2 * m) * k, 6, S.mac ? '#060607' : '#0c0d0f');
    const tx = L.mainCx, tz = S.D / 2 - S.tpm - S.tp[1] / 2, [tw, td] = S.tp;
    if (S.mac) { c.strokeStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.22)'; c.lineWidth = 2; rect(c, X(tx - tw / 2), Z(tz - td / 2), tw * k, td * k, 9); c.stroke(); }
    else { rect(c, X(tx - tw / 2), Z(tz - td / 2), tw * k, td * k, 8, 'rgba(0,0,0,.35)'); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.stroke(); rect(c, X(tx - tw / 2) + 4, Z(tz - td / 2) + 4, tw * k - 8, td * k - 8, 6); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.stroke(); }
    if (S.spk) for (const s of [-1, 1]) { // colonnes de trous de haut-parleur de chaque côté du clavier
      const xa = s < 0 ? -dw / 2 + 0.035 : L.x1 + 0.03, xb = s < 0 ? L.x0 - 0.03 : dw / 2 - 0.035, n = Math.max(2, Math.round(Math.abs(xb - xa) / 0.024)), cols = Math.min(n, 6);
      c.fillStyle = '#08080a'; for (let i = 0; i < cols; i++) for (let j = 0; j < 38; j++) { const x = xa + (xb - xa) * (cols < 2 ? 0.5 : i / (cols - 1)), z = L.z0 + 0.02 + j * (L.z1 - L.z0 - 0.04) / 37; c.beginPath(); c.arc(X(x), Z(z), 0.0045 * k, 0, 7); c.fill(); }
    }
    if (S.power) { const px = L.x1 - 0.1, pz = L.z0 - 0.08; c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(X(px), Z(pz), 0.034 * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(X(px), Z(pz), 0.014 * k, -2.3, 1.3 + 3.14 - 0.9); c.stroke(); }
    if (S.vents) { c.fillStyle = '#0a0b0c'; const zb = -S.D / 2 + 0.02, zt = S.zh - 0.06; for (const s of [-1, 1]) for (let j = 0; j < 8; j++) { const x0 = s < 0 ? -dw / 2 + 0.3 : 0.25, z = zb + j * (zt - zb) / 8; if (zt - zb > 0.1) rect(c, X(x0), Z(z), 1.4 * k, 0.014 * k, 2, '#0a0b0c'); } }
  });
}

// ── Ports (flancs) ──────────────────────────────────────────────────────────
function port(c, t, x, y, k, rim) {
  const R = (w, h, r, f) => rect(c, x - w * k / 2, y - h * k / 2, w * k, h * k, r * k, f), line = (w, h, r) => { R(w + 0.008, h + 0.008, r + 0.004); c.strokeStyle = rim; c.lineWidth = 1.5; c.stroke(); };
  if (t === 'usbc') { line(0.088, 0.028, 0.014); R(0.084, 0.024, 0.012, '#040405'); R(0.05, 0.005, 0.002, '#3d4046'); }
  else if (t === 'magsafe') { line(0.11, 0.02, 0.006); R(0.106, 0.016, 0.005, '#040405'); R(0.07, 0.004, 0.001, '#8a8d93'); }
  else if (t === 'jack') { line(0.03, 0.03, 0.015); R(0.026, 0.026, 0.013, '#030304'); }
  else if (t === 'sd') { line(0.16, 0.016, 0.003); R(0.156, 0.012, 0.002, '#040405'); }
  else if (t === 'hdmi') { line(0.15, 0.052, 0.008); R(0.146, 0.048, 0.006, '#040405'); R(0.11, 0.008, 0.001, '#33363b'); }
  else if (t === 'usba') { line(0.145, 0.062, 0.004); R(0.141, 0.058, 0.003, '#040405'); R(0.11, 0.012, 0.001, '#2d4f86'); }
  else if (t === 'rj45') { line(0.15, 0.115, 0.006); R(0.146, 0.111, 0.004, '#040405'); R(0.05, 0.02, 0.002, '#26282c'); }
  else if (t === 'dc') { line(0.06, 0.06, 0.03); R(0.056, 0.056, 0.028, '#040405'); R(0.014, 0.014, 0.007, '#6b6e74'); }
}
function sideTex(S, cs, side, pw, ph) { // flanc : coque + ports ; u va vers l'avant à gauche, vers l'arrière à droite
  const k = 600;
  return tex(pw * k, ph * k, c => {
    c.fillStyle = cs; c.fillRect(0, 0, pw * k, ph * k); const dark = lum(cs) < 0.25, rim = dark ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.3)';
    for (const [t, d] of S.ports[side]) { const z = S.D / 2 - d; port(c, t, (side === 'L' ? z + pw / 2 : pw / 2 - z) * k, ph * k / 2, k, rim); }
    if (S.vents) { for (let j = 0; j < 9; j++) { const z = -S.D / 2 + 0.2 + j * 0.034; rect(c, (side === 'L' ? z + pw / 2 : pw / 2 - z) * k, ph * k * 0.2, 0.014 * k, ph * k * 0.6, 2, '#08090a'); } }
  });
}
function rearTex(S, cs, pw, ph) {
  const k = 500;
  return tex(pw * k, ph * k, c => { c.fillStyle = cs; c.fillRect(0, 0, pw * k, ph * k);
    for (const s of [0, 1]) { const gx = s ? pw * 0.54 : pw * 0.08, gw = pw * 0.38; rect(c, gx * k, ph * k * 0.14, gw * k, ph * k * 0.72, 4, '#07080a'); for (let i = 0; i < 12; i++) { c.fillStyle = cs; c.fillRect((gx + 0.05) * k + i * (gw - 0.1) * k / 12, ph * k * 0.14, 0.012 * k, ph * k * 0.72); } }
  });
}

// ── Capot : verre et bords noirs, dos avec logo ─────────────────────────────
function apple(c, cx, cy, s, bg) { // pomme stylisée, hauteur ≈ s
  c.save(); c.translate(cx, cy); c.scale(s, s); c.beginPath(); c.moveTo(0, -0.27);
  c.bezierCurveTo(0.12, -0.37, 0.38, -0.38, 0.45, -0.1); c.bezierCurveTo(0.49, 0.06, 0.42, 0.2, 0.36, 0.32); c.bezierCurveTo(0.28, 0.46, 0.18, 0.52, 0.08, 0.5); c.bezierCurveTo(0.04, 0.49, 0.02, 0.47, 0, 0.47);
  c.bezierCurveTo(-0.02, 0.47, -0.04, 0.49, -0.08, 0.5); c.bezierCurveTo(-0.18, 0.52, -0.28, 0.46, -0.36, 0.32); c.bezierCurveTo(-0.42, 0.2, -0.49, 0.06, -0.45, -0.1); c.bezierCurveTo(-0.38, -0.38, -0.12, -0.37, 0, -0.27); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(0.02, -0.3); c.bezierCurveTo(0.02, -0.42, 0.1, -0.5, 0.22, -0.52); c.bezierCurveTo(0.22, -0.4, 0.14, -0.32, 0.02, -0.3); c.closePath(); c.fill();
  c.fillStyle = bg; c.beginPath(); c.arc(0.5, -0.04, 0.16, 0, 7); c.fill(); c.restore();
}
function glassTex(S, gw, gh) { // vitre : bords noirs, bande du haut (encoche, îlot, caméra) ; la surface affichée est un plan à part
  const k = 300, X = x => (x + gw / 2) * k, Y = y => (S.y0 + S.Ld - (S.Ld - gh) / 2 - y) * k;
  return tex(gw * k, gh * k, c => {
    const dx = X(-S.wd / 2), dy = Y(S.y0 + S.chin + S.hd), r = S.mac ? 0.02 * k : 0.012 * k;
    rect(c, 0, 0, gw * k, gh * k, S.mac ? 0.05 * k : 0.025 * k, S.mac ? '#030304' : '#08090a');
    rect(c, dx, dy, S.wd * k, S.hd * k, r, S.island ? '#000' : '#090b10');
    const nh = S.notch * k, cx = X(0);
    if (S.mac && S.notch && !S.island) { const nw = S.wd * 0.15 * k; c.fillStyle = '#000'; c.beginPath(); c.moveTo(cx - nw / 2 - 8, dy - 2); c.lineTo(cx + nw / 2 + 8, dy - 2); c.lineTo(cx + nw / 2 + 8, dy); c.quadraticCurveTo(cx + nw / 2, dy, cx + nw / 2, dy + 8); c.lineTo(cx + nw / 2, dy + nh - 8); c.quadraticCurveTo(cx + nw / 2, dy + nh, cx + nw / 2 - 8, dy + nh); c.lineTo(cx - nw / 2 + 8, dy + nh); c.quadraticCurveTo(cx - nw / 2, dy + nh, cx - nw / 2, dy + nh - 8); c.lineTo(cx - nw / 2, dy + 8); c.quadraticCurveTo(cx - nw / 2, dy, cx - nw / 2 - 8, dy); c.fill(); lens(c, cx, dy + nh * 0.4, k); }
    if (S.island) { rect(c, cx - 0.17 * k, dy + 0.012 * k, 0.34 * k, 0.08 * k, 0.04 * k, '#000'); lens(c, cx + 0.1 * k, dy + 0.052 * k, k); }
    if (S.cam) lens(c, cx, dy - S.bez * k * 0.5, k);
  });
}
function lens(c, x, y, k) { c.fillStyle = '#0a1020'; c.beginPath(); c.arc(x, y, 0.009 * k, 0, 7); c.fill(); c.strokeStyle = '#1b2a4a'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#243a66'; c.beginPath(); c.arc(x - 0.002 * k, y - 0.002 * k, 0.0025 * k, 0, 7); c.fill(); }
function backTex(S, cs, bw, bh, mode) { // dos du capot : 'color', 'rough' (carte de rugosité) ou 'glow' (logo lumineux)
  const k = 260, dark = lum(cs) < 0.25;
  return tex(bw * k, bh * k, c => {
    const bg = mode === 'color' ? cs : mode === 'rough' ? '#fff' : '#000'; c.fillStyle = bg; c.fillRect(0, 0, bw * k, bh * k);
    const fg = mode === 'color' ? (dark ? 'rgba(255,255,255,.5)' : 'rgba(40,42,46,.55)') : mode === 'rough' ? '#3a3a3a' : '#fff4e0', cx = bw * k / 2, cy = bh * k / 2;
    c.fillStyle = fg; c.strokeStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (S.brand === 'apple') { if (mode !== 'glow' || S.glowLogo) apple(c, cx, cy, 0.34 * k, bg); }
    else if (mode === 'color') {
      if (S.brand === 'rog') { c.lineWidth = 0.012 * k; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(bw * k * (0.1 + i * 0.07), bh * k); c.lineTo(bw * k * (0.5 + i * 0.07), 0); c.stroke(); } c.font = `italic 900 ${0.26 * k}px ${FONT}`; c.fillText('ROG', cx - bw * k * 0.22, cy); c.font = `600 ${0.06 * k}px ${FONT}`; c.fillText('STRIX', cx - bw * k * 0.22, cy + 0.2 * k); }
      else if (S.brand === 'tuf') { c.font = `900 ${0.3 * k}px ${FONT}`; c.fillText('TUF', cx - bw * k * 0.2, cy); c.font = `700 ${0.08 * k}px ${FONT}`; c.letterSpacing = `${0.012 * k}px`; c.fillText('GAMING', cx - bw * k * 0.2, cy + 0.22 * k); c.letterSpacing = '0px'; c.lineWidth = 3; c.strokeRect(bw * k * 0.04, bh * k * 0.05, bw * k * 0.92, bh * k * 0.9); }
      else { c.font = `700 ${0.13 * k}px ${FONT}`; c.letterSpacing = `${0.03 * k}px`; c.fillText('ASUS', cx, cy); c.letterSpacing = '0px'; }
    }
  }, mode === 'color' || mode === 'glow');
}
const lightbar = () => tex(1024, 16, c => { const g = c.createLinearGradient(0, 0, 1024, 0); [['#00e5ff', 0], ['#3b6bff', 0.3], ['#d63bff', 0.65], ['#ff7a2e', 1]].forEach(([q, p]) => g.addColorStop(p, q)); c.fillStyle = g; c.fillRect(0, 0, 1024, 16); });

// ── Assemblage ──────────────────────────────────────────────────────────────
function build(g, S, { color }) {
  const cs = hex(color), W = S.W, D = S.D, metal = S.mac ? 0.45 : 0.2, rough = S.mac ? 0.4 : 0.48;
  const body = o => phys({ metalness: metal, roughness: rough, ...o }), plane = (w, h, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.receiveShadow = true; return p; };
  const shellM = body({ color, ...(S.mac ? {} : { normalMap: rep(T.grainNormal, 5, 5), normalScale: new THREE.Vector2(0.1, 0.1) }) });
  const top = zz => S.ft + S.bh + S.rise * (0.5 - zz / D), L = layout(S);

  const base = reg(new THREE.Mesh(slab(W, D, S.bh, S.rc, S.b, S.rise), shellM)); base.position.y = S.ft; g.add(base);
  const e = S.b + 0.25 * S.rc, dw = W - 2 * e, dd = D - 2 * e, deck = new THREE.Group(); deck.position.y = S.ft + S.bh + S.rise / 2 + 0.0012; deck.rotation.x = Math.atan(S.rise / D); g.add(deck);
  const dm = plane(dw, dd, body({ map: deckTex(S, L, cs, dw, dd) })); dm.rotation.x = -Math.PI / 2; deck.add(dm);
  const A = atlas(L, S, false), km = phys({ map: A.tex, roughness: S.mac ? 0.55 : 0.5 });
  if (!S.mac) { km.emissiveMap = atlas(L, S, true).tex; km.emissive = new THREE.Color(0xffffff); km.emissiveIntensity = S.glow; }
  deck.add(reg(new THREE.Mesh(keysGeo(L.keys, S.kh, A.cell, A), km)));

  // flancs (ports), dos (aérations)
  const sh = S.bh - 2 * S.b, pw = D - 2 * S.rc;
  for (const [s, side] of [[-1, 'L'], [1, 'R']]) { const p = plane(pw, sh, body({ map: sideTex(S, cs, side, pw, sh) })); p.rotation.y = s * Math.PI / 2; p.position.set(s * (W / 2 + 0.0008), S.ft + S.b + sh / 2, 0); g.add(p); }
  if (S.vents) { const rh = S.bh + S.rise - 2 * S.b, p = plane(W - 2 * S.rc, rh, body({ map: rearTex(S, cs, W - 2 * S.rc, rh) })); p.rotation.y = Math.PI; p.position.set(0, S.ft + S.b + rh / 2, -D / 2 - 0.0008); g.add(p); }
  if (S.bar) { const p = plane(W - 2 * S.rc - 0.1, 0.012, phys({ color: 0, emissive: 0xffffff, emissiveMap: lightbar(), emissiveIntensity: 2.2, roughness: 0.3 })); p.position.set(0, S.ft + S.bh * 0.42, D / 2 + 0.0008); g.add(p); }

  // pieds en caoutchouc (un InstancedMesh) et charnière
  const feet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, S.ft, 14), M.rubber, 4), m4 = new THREE.Matrix4(); let n = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) feet.setMatrixAt(n++, m4.makeTranslation(sx * (W / 2 - 0.25), S.ft / 2, sz * (D / 2 - 0.22))); g.add(feet);
  const hm = phys({ color: 0x0d0d0f, roughness: 0.55, metalness: 0.4 });
  if (S.mac) { const h = new THREE.CylinderGeometry(S.hr, S.hr, W * 0.74, 20); h.rotateZ(Math.PI / 2); const m = reg(new THREE.Mesh(h, hm)); m.position.set(0, S.yh, S.zh); g.add(m); }
  else { const hs = [-1, 1].map(s => { const h = new THREE.CylinderGeometry(S.hr, S.hr, 0.3, 16); h.rotateZ(Math.PI / 2); h.translate(s * (W / 2 - 0.4), 0, 0); return h; }); const m = reg(new THREE.Mesh(merge(hs), hm)); m.position.set(0, S.yh - 0.0, S.zh); g.add(m); }

  // capot incliné : coque, vitre, surface affichée, dos
  const lid = new THREE.Group(); lid.position.set(0, S.yh, S.zh); lid.rotation.x = -OPEN; g.add(lid);
  const lb = S.mac ? 0.011 : 0.014, shell = reg(new THREE.Mesh(lidSlab(W, S.Ld, S.lt, S.mac ? S.rc : 0.04, lb), shellM)); shell.position.y = S.y0 + S.Ld / 2; lid.add(shell);
  const m = S.mac ? 0.005 : 0.008, gw = W - 2 * m, gh = S.Ld - 2 * m, gl = plane(gw, gh, phys({ map: glassTex({ ...S, y0: S.y0 }, gw, gh), roughness: 0.3, specularIntensity: 0.25, envMapIntensity: 0.35, alphaTest: 0.5 }));
  gl.material.alphaToCoverage = true; gl.position.set(0, S.y0 + S.Ld / 2, S.lt / 2 + 0.0012); lid.add(gl);
  const sh2 = S.hd - S.notch, scr = plane(S.wd, sh2, new THREE.MeshBasicMaterial({ color: 0x000000 })); scr.receiveShadow = false;
  scr.position.set(0, S.y0 + S.chin + sh2 / 2, S.lt / 2 + 0.0042); lid.add(scr);
  const bi = lb + 0.3 * (S.mac ? S.rc : 0.04), bw = W - 2 * bi, bh = S.Ld - 2 * bi, bm = body({ map: backTex(S, cs, bw, bh, 'color') });
  if (S.mac) { bm.roughnessMap = backTex(S, cs, bw, bh, 'rough'); if (S.glowLogo) { bm.emissiveMap = backTex(S, cs, bw, bh, 'glow'); bm.emissive = new THREE.Color(0xffffff); bm.emissiveIntensity = 1.1; } }
  const bk = plane(bw, bh, bm); bk.rotation.y = Math.PI; bk.position.set(0, S.y0 + S.Ld / 2, -S.lt / 2 - 0.0012); lid.add(bk);
  return { screen: scr, sees: 'dash', view: [S.wd, sh2] };
}

const mk = k => { const S = prep(SPECS[k]), { zmin, ymax } = lidBox(S); return { name: S.name, build: (g, o) => build(g, S, o), rect: [-S.W / 2, S.W / 2, Math.min(zmin, -S.D / 2), S.D / 2].map(v => +v.toFixed(4)), h: +Math.max(ymax, S.ft + S.bh + S.rise).toFixed(4), c: [S.c], names: [tl('Couleur')], turn: 0 }; };
export const PORTABLES = Object.fromEntries(Object.keys(SPECS).map(k => [k, mk(k)]));
