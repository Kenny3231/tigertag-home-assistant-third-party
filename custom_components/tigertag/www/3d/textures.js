// Textures procédurales. Les plus longues à calculer sont lues toutes faites dans assets/tex ; un fichier absent est recalculé.
// Pour les refaire après un changement de dessin : vider assets/tex, ouvrir la page, enregistrer chaque texture en webp.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const LAT = Float32Array.from({ length: 65536 }, rnd);
const lat = (x, y, px, py) => LAT[(((x % px) + px) % px) + (((y % py) + py) % py) * 256];
const sm = t => t * t * (3 - 2 * t);
function noise(x, y, px, py) { // bruit de valeur, périodique (px, py ≤ 256)
  const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy);
  const a = lat(ix, iy, px, py), b = lat(ix + 1, iy, px, py), c = lat(ix, iy + 1, px, py), d = lat(ix + 1, iy + 1, px, py);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u, v, fx, fy, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct && fx <= 256 && fy <= 256; o++, fx *= 2, fy *= 2, a *= 0.5) { s += a * noise(u * fx, v * fy, fx, fy); n += a; }
  return s / n;
}

function tex(size, fn, srgb, h = size) {
  const cv = document.createElement('canvas'); cv.width = size; cv.height = h;
  const c = cv.getContext('2d'), im = c.createImageData(size, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < size; x++, i += 4) {
    const p = fn(x / size, 1 - (y + 0.5) / h);
    im.data[i] = p[0] * 255; im.data[i + 1] = p[1] * 255; im.data[i + 2] = p[2] * 255; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const FIRST = ['strandNormal', 'strandMap', 'deskMap', 'floorMap', 'woodRough', 'plasterNormal', 'grainNormal', 'brushedRough', 'kraftMap'], LATER = ['concrete', 'blocks', 'blocksNormal'], made = {};
const fetchTex = async n => { try { const r = await fetch(new URL(`assets/tex/${n}.webp`, import.meta.url)); if (r.ok) made[n] = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { /* recalculée plus bas */ } }; // décodée hors du fil principal
const later = Promise.all(LATER.map(fetchTex)); await Promise.all(FIRST.map(fetchTex)); if (['maker', 'garage'].includes(localStorage.getItem('univers'))) await later;
function ready(name, make, srgb) { // texture toute faite, sinon calculée
  if (!made[name]) return make(); const t = new THREE.Texture(made[name]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function normalFrom(size, height, k) {
  const e = 1 / size;
  return tex(size, (u, v) => {
    const h = height(u, v), dx = (height(u + e, v) - h) * k, dy = (height(u, v + e) - h) * k, l = Math.hypot(dx, dy, 1);
    return [0.5 - dx / l / 2, 0.5 - dy / l / 2, 0.5 + 0.5 / l];
  });
}

// Brins de filament : 34 spires par motif, chaque tour décale d'une spire (vraie hélice, raccord parfait).
const TURNS = 34;
const jit = Float32Array.from({ length: TURNS }, rnd);
const strand = (u, v) => {
  const w = v * TURNS + u + 0.10 * Math.sin(u * 6.283 * 3 + v * 6.283 * 2);
  const i = ((Math.floor(w) % TURNS) + TURNS) % TURNS;
  return [(w - Math.floor(w) - 0.5) * 2, jit[i]];
};
export const strandNormal = ready('strandNormal', () => tex(1024, (u, v) => {
  const n = strand(u, v)[0] * 0.86;
  return [0.5, 0.5 + n / 2, 0.5 + Math.sqrt(1 - n * n) / 2];
}));
export const strandMap = ready('strandMap', () => tex(1024, (u, v) => {
  const [x, j] = strand(u, v);
  const g = (0.42 + 0.58 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 5)), 0.8)) * (0.94 + 0.06 * j);
  return [g, g, g];
}, true), true);

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const cl = x => Math.max(0, Math.min(1, x));

function planks(n, tones) {
  return (u, v) => {
    const row = Math.floor(v * n), off = LAT[row * 31 + 5], uu = (u + off) % 1;
    const board = Math.floor(uu * 2), id = LAT[row * 17 + board * 7 + 900];
    const ring = fbm(uu, (v + id) % 1, 4, 64, 3);
    const wave = Math.sin((v * n * 7 + ring * 9 + fbm(uu, v, 3, 8, 2) * 5) * 3.1) * 0.5 + 0.5;
    const pores = fbm(uu, v, 16, 256, 1);
    let c = mix(tones[0], tones[1], cl(wave * 0.45 + ring * 0.35 + id * 0.3));
    c = mix(c, tones[2], cl((pores - 0.62) * 1.5));
    const ev = Math.abs((v * n) % 1 - 0.5), eu = Math.abs((uu * 2) % 1 - 0.5);
    const gap = ev > 0.5 - 0.0025 * n || eu > 0.4988 ? 0.35 : 1;
    return c.map(x => x * gap * (0.88 + id * 0.2));
  };
}
const OAK = [[0.60, 0.43, 0.27], [0.74, 0.57, 0.38], [0.42, 0.28, 0.16]];
export const deskMap = ready('deskMap', () => tex(2048, planks(6, OAK), true, 1024), true);
export const floorMap = ready('floorMap', () => tex(2048, planks(8, [[0.36, 0.27, 0.20], [0.47, 0.37, 0.28], [0.22, 0.16, 0.11]]), true), true);
export const woodRough = ready('woodRough', () => tex(512, (u, v) => { const r = 0.42 + 0.25 * fbm(u, v, 8, 128, 2); return [r, r, r]; }));
export const plasterNormal = ready('plasterNormal', () => normalFrom(1024, (u, v) => fbm(u, v, 32, 32, 4) + 0.35 * fbm(u, v, 128, 128, 2), 2.2));
export const grainNormal = ready('grainNormal', () => normalFrom(512, (u, v) => fbm(u, v, 128, 128, 2), 0.9));
export const brushedRough = ready('brushedRough', () => tex(512, (u, v) => { const r = 0.30 + 0.22 * fbm(u, v, 2, 256, 1); return [r, r, r]; }));
export const kraftMap = ready('kraftMap', () => tex(512, (u, v) => {
  const f = fbm(u, v, 32, 128, 3), s = fbm(u, v, 8, 8, 2);
  return mix([0.60, 0.45, 0.29], [0.76, 0.61, 0.43], cl(f * 0.7 + s * 0.4));
}, true), true);

// fichier image du dossier ; null s'il manque, l'appelant garde alors son dessin de secours
export const image = src => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { console.warn('Image introuvable :', src); ok(null); }; i.src = /^(https?|data|blob):/.test(src) ? src : new URL(src, import.meta.url).href; });

// ── Garage : béton et parpaings peints (2 blocs × 4 rangs, soit 10 × 8 unités), créés à la demande ──
const once = fn => { let v; return () => v ??= fn(); };
export const concrete = once(() => ready('concrete', () => tex(1024, (u, v) => { const a = fbm(u, v, 4, 4, 4), b = fbm(u, v, 128, 128, 2), g = 0.5 + 0.26 * a + 0.12 * b - 0.35 * Math.max(0, fbm(u, v, 3, 3, 3) - 0.62); return [g, g * 0.985, g * 0.96]; }, true), true));
export const blocks = once(() => {
  const joint = (u, v) => { const y = v * 4, r = Math.floor(y), x = ((u * 2 + (r % 2) / 2) % 1), e = Math.min(Math.min(x, 1 - x) * 5, Math.min(y - r, 1 - y + r) * 2); return cl(e / 0.09); };
  return [ready('blocks', () => tex(1024, (u, v) => { const j = joint(u, v), g = (0.62 + 0.16 * fbm(u, v, 6, 6, 3) + 0.05 * fbm(u, v, 128, 128, 1)) * (0.7 + 0.3 * j); return [g, g * 0.98, g * 0.93]; }, true), true), ready('blocksNormal', () => normalFrom(1024, (u, v) => joint(u, v) * 0.9 + 0.35 * fbm(u, v, 128, 128, 2), 2.2))];
});

export function label(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Éclairage d'ambiance HDR : une pièce avec une grande fenêtre à gauche et un plafond clair.
export function roomEnvironment() {
  const W = 512, H = 256, d = new Float32Array(W * H * 4);
  const soft = (x, a, b, e) => sm(cl((x - a) / e)) * sm(cl((b - x) / e));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, i = (y * W + x) * 4; // v = 1 : zénith
    let c = v > 0.72 ? [0.62, 0.63, 0.64] : v < 0.36 ? [0.16, 0.12, 0.09] : [0.40, 0.42, 0.42];
    const add = (k, col) => { c = c.map((q, n) => q + k * col[n]); };
    for (const [a, b] of [[0.80, 0.86], [0.87, 0.93]]) add(soft(u, a, b, 0.006) * soft(v, 0.50, 0.74, 0.01), [9.5, 10.3, 11.5]);
    add(soft(u, 0.64, 0.76, 0.01) * soft(v, 0.74, 0.80, 0.01), [9, 8.2, 7]);   // réglette plafond
    add(soft(u, 0.54, 0.62, 0.02) * soft(v, 0.52, 0.66, 0.02), [2.2, 1.8, 1.3]); // reflet chaud à droite
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 1;
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// ── Décor des univers (canvas, créés à la demande) ──────────────────────────
// tissage uni, 16 fils par unité (à répéter)
export const weaveNormal = once(() => normalFrom(256, (u, v) => { const a = u * 16, b = v * 16, x = a % 1, y = b % 1; return ((Math.floor(a) + Math.floor(b)) & 1 ? Math.sin(Math.PI * x) : Math.sin(Math.PI * y)) * 0.5 + 0.5 * fbm(u, v, 64, 64, 1); }, 2.6));
// tapis laine de 22 × 13 : fond, losanges, bordure et filet
export const rugMap = once(() => label(1024, 600, (c, w, h) => {
  c.fillStyle = '#8c8574'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6000; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '255,248,232' : '50,44,34'},${0.04 + rnd() * 0.06})`; const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12); c.stroke(); }
  c.strokeStyle = 'rgba(255,250,236,0.2)'; c.lineWidth = 3; for (let x = -h; x < w + h; x += 68) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
  c.fillStyle = 'rgba(70,60,45,0.16)'; for (let x = 34; x < w; x += 68) for (let y = 34; y < h; y += 68) { c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 12, y); c.lineTo(x, y + 12); c.lineTo(x - 12, y); c.fill(); }
  const ring = (i, e, col) => { c.strokeStyle = col; c.lineWidth = e; c.strokeRect(i + e / 2, i + e / 2, w - 2 * i - e, h - 2 * i - e); };
  ring(0, 40, '#363f49'); ring(40, 8, '#d8d0bc'); ring(48, 4, '#363f49'); ring(76, 3, '#d8d0bc');
}));
// fines franges : une plaque à bords découpés
export const fringeMap = once(() => label(64, 512, (c, w, h) => { for (let y = 1.5; y < h; y += 3) { c.strokeStyle = rnd() < 0.5 ? '#bfb69f' : '#a99f88'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(w * 0.5, y + (rnd() - 0.5) * 6, w, y + (rnd() - 0.5) * 7); c.stroke(); } }));
// tapis antifatigue : picots en losange, 4 par motif (à répéter)
export const bumpNormal = once(() => normalFrom(256, (u, v) => { const x = (u * 4) % 1 - 0.5, y = (v * 4) % 1 - 0.5; return sm(cl(1 - (Math.abs(x) + Math.abs(y)) * 2.1)); }, 3));
// dalle de béton à joints de dilatation, fissures et tache d'huile ; la bosse (joints creux) est jointe
export const slab = once(() => {
  const w = 1024, c0 = concrete().image, joints = (c, col, e) => { c.strokeStyle = col; c.lineWidth = e; c.strokeRect(0, 0, w, w); };
  const map = label(w, w, c => {
    c.drawImage(c0, 0, 0, w, w);
    const g = c.createRadialGradient(700, 330, 4, 700, 330, 110); g.addColorStop(0, 'rgba(25,22,18,0.55)'); g.addColorStop(1, 'rgba(25,22,18,0)'); c.fillStyle = g; c.fillRect(560, 190, 280, 280);
    c.strokeStyle = 'rgba(30,30,28,0.55)'; c.lineWidth = 1.4; for (let [x, y] of [[180, 40], [520, 800], [820, 620]]) { c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 9; i++) c.lineTo(x += (rnd() - 0.35) * 40, y += 24 + rnd() * 30); c.stroke(); }
    joints(c, 'rgba(18,18,18,0.9)', 14); joints(c, 'rgba(18,18,18,1)', 6); joints(c, 'rgba(235,232,224,0.18)', 26);
  });
  const bump = label(256, 256, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); joints(c, 'rgba(0,0,0,0.35)', 5); joints(c, '#000', 2); }, false);
  for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return [map, bump];
});
// bois d'établi usé : le chêne de deskMap griffé, taché d'huile et de peinture
export const worn = once(() => { const t = label(1024, 512, (c, w, h) => {
  c.drawImage(deskMap.image, 0, 0, w, h); c.fillStyle = 'rgba(40,30,20,0.28)'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 50, g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(15,12,10,0.5)'); g.addColorStop(1, 'rgba(15,12,10,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  c.lineWidth = 1; for (let i = 0; i < 420; i++) { c.strokeStyle = rnd() < 0.7 ? 'rgba(235,215,185,0.22)' : 'rgba(20,14,8,0.35)'; const x = rnd() * w, y = rnd() * h, a = (rnd() - 0.5) * 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (10 + rnd() * 60), y + Math.sin(a) * (10 + rnd() * 60)); c.stroke(); }
  for (const [col, n] of [['#a81e18', 5], ['#2e6b8a', 4], ['#d8d6cf', 4]]) for (let i = 0; i < n; i++) { c.fillStyle = col; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 5, 1.5 + rnd() * 3, rnd() * 3, 0, 7); c.fill(); }
  c.globalAlpha = 1;
}); return t; });
