// Générateur de racks : une famille (type) + les champs TigerTag levels × positions × depths.
// Pour ajouter un modèle, ajouter une entrée à TYPES. Cotes : CATALOGUE.md. 1 unité = 100 mm.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, ROD, phys, rep, glass, glow, box, rod, extr, rr, plate, text, hygro, printed, FONT } from './parts.js';
import { AMS_TYPES, PITCH, cover } from './ams.js';
import { tl, num } from './i18n.js';

const ROW = 2.12, GAP = 0.55; // écart entre rangs, demi-écart entre les deux barres d'un rang
const LID = { ...AMS_TYPES.ams1, yl: 0.74 }, TUB = 1.0, FEET = 0.6, BACK = 0.35; // boîte à couvercle d'AMS : couvercle récupéré, hauteur du bac, débord des pieds devant, place du couvercle ouvert derrière
const boxes = n => Math.ceil(n / LID.n), STEP = LID.W + 0.06; // une boîte toutes les 4 places, côte à côte
// def / max : [étages, places, rangs]. per : places par boîte. base : 1re barre, lh : entre étages, top : au-dessus de la dernière barre, board : la même hauteur quand un dessus est ajouté, d : profondeur pour un rang
export const TYPES = {
  mural:    { name: tl('Mural'),         make: mural,   def: [2, 6, 1],  max: [4, 24, 1],  pitch: 0.72, wall: true,  ref: 'Racks muraux 2 étages, 12 bobines' },
  sol:      { name: tl('Étagère au sol'), make: open,   def: [5, 9, 2],  max: [7, 14, 3],  pitch: 0.68, base: 1.0, lh: 2.6, top: 1.6, board: 2.45, d: 3.2, tube: 0.25, square: true, ref: 'VEVOR 5 niveaux, 63,5 × 32 × 130 cm, 45 bobines par rang' },
  tour:     { name: tl('Tour modulaire'), make: open,   def: [9, 6, 2],  max: [10, 6, 3],  pitch: 0.68, base: 0.4, lh: 2.5, top: 0.1, d: 3.0, tube: 0.16, joints: true, ref: 'Tour 9 niveaux, 44 × 30 × 204 cm, 54 bobines par rang' },
  comptoir: { name: tl('Posé sur table'), make: open,   def: [2, 6, 1],  max: [3, 10, 1],  pitch: 0.68, base: 0.55, lh: 2.15, top: 0.7, d: 1.6, tube: 0.12, table: true, ref: 'Rack 2 niveaux, 43 × 16 × 34 cm, 12 bobines' },
  chariot:  { name: tl('Chariot'),       make: open,    def: [2, 9, 2],  max: [3, 12, 3],  pitch: 0.68, base: 1.0, lh: 2.8, top: 2.95, d: 1.88, tube: 0.25, square: true, wheels: true, ref: 'Raweao à roulettes, 63 × 40 × 67,5 cm, 36 à 40 bobines' },
  boite:    { name: tl('Boîte sèche'),   make: boite,   def: [1, 5, 1],  max: [1, 10, 2],  pitch: 0.76, table: true, ref: 'Caisse étanche à joint, façon Box2' },
  dome:     { name: tl('Boîte à couvercle d’AMS'), make: dome, def: [1, 8, 1], max: [1, 16, 1], per: LID.n, at: (p, n) => (Math.floor(p / LID.n) - (boxes(n) - 1) / 2) * STEP + (p % LID.n - (LID.n - 1) / 2) * PITCH, table: true, ref: 'Couvercle d’un AMS de 1re génération sur un bac imprimé, 4 bobines par boîte' },
  armoire:  { name: tl('Armoire sèche'), make: armoire, def: [3, 5, 3],  max: [5, 10, 3],  pitch: 0.77, ref: 'Armoire vitrée régulée, façon Box1' },
};
const whitePowder = phys({ color: 0xe6e6e2, roughness: 0.55, metalness: 0.1, normalMap: M.powder.normalMap, normalScale: M.powder.normalScale });

const lift = (t, loaded) => t.wheels ? t.top : loaded && t.board || 0; // hauteur du dessus, ou 0 : l'étagère au sol n'en a un que si elle porte quelque chose
// encombrement [largeur, hauteur, profondeur] sans rien dessiner ; mêmes formules que les fonctions ci-dessous
export function sizeOf({ type, levels: L, positions: n, depths: R, loaded }) {
  const t = TYPES[type], up = lift(t, loaded);
  if (type === 'mural') return [n * t.pitch + 0.55, (L - 1) * 2.4 + 2.2, 2.4];
  if (type === 'boite') return [n * t.pitch + 0.5, 2.65, 2.9 + (R - 1) * ROW];
  if (type === 'dome') return [boxes(n) * STEP, TUB + LID.H - LID.yl, LID.D + FEET + BACK];
  if (type === 'armoire') return [n * t.pitch + 0.45, L * 2.55 + 1.25, R * ROW + 0.34];
  return [n * t.pitch + 0.3 + t.tube + (t.wheels ? 1.4 : 0), t.base + (L - 1) * t.lh + (up ? up + 0.16 : Math.max(t.top, 1.95)), t.d + (R - 1) * ROW];
}
export const flatTop = type => type === 'boite' || holds(type); // on peut poser quelque chose dessus
export const holds = type => ['sol', 'armoire', 'chariot'].includes(type); // assez solide pour une imprimante

// noms des rangées / colonnes définis dans Studio, sinon A, B… et 1, 2…
export const levelName = (r, l) => String(r.levelNames?.[l] || '').trim() || String.fromCharCode(65 + l);
const short = (r, l) => levelName(r, l).slice(0, 6), tag = (r, l, min) => Math.max(min, 0.15 * short(r, l).length + 0.06); // Studio limite à 6 caractères
export const posName = (r, p) => String(r.posNames?.[p] || '').trim() || String(p + 1);
export function buildRack(cfg) {
  const t = TYPES[cfg.type]; if (!t) throw new Error(`Type de rack inconnu : ${cfg.type}`);
  const g = new THREE.Group(), slots = [], paint = cfg.color === 'blanc' ? whitePowder : M.powder;
  const add = (l, p, d, y, z, out) => { // un emplacement + sa plaque s'il est bloqué
    const x = t.at ? t.at(p, cfg.positions) : (p - (cfg.positions - 1) / 2) * t.pitch, key = `${l}:${p}:${d}`, locked = !!cfg.locked?.includes(key);
    slots.push({ id: `${cfg.id}:${key}`, label: `${cfg.name} · ${levelName(cfg, l)}${cfg.levelNames?.[l] || cfg.posNames?.[p] ? ' ' : ''}${posName(cfg, p)}${d ? ` · ${tl`rang ${d + 1}`}` : ''}`, base: new THREE.Vector3(x, y, z), half: GAP, out: new THREE.Vector3(...out), locked });
    if (!locked) return;
    const q = plate(g, 0.62, 1.5, x, y + ROD + 0.012, z + 0.02, (c, w, h) => { c.fillStyle = '#e2b01f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = w * 0.2; for (let k = -h; k < h * 2; k += w * 0.55) { c.beginPath(); c.moveTo(-9, k); c.lineTo(w + 9, k + w); c.stroke(); } }, 200);
    q.rotation.x = -Math.PI / 2; q.castShadow = true;
  };
  const r = t.make({ cfg, t, g, add, paint });
  if (cfg.tint && cfg.type !== 'armoire') { // néon à la couleur du rack (l'armoire a déjà ses barres)
    const b = new THREE.Box3().setFromObject(g);
    box(g, glow(cfg.tint, 3, true), (b.max.x - b.min.x) * 0.92, 0.05, 0.05, (b.min.x + b.max.x) / 2, b.min.y + 0.03, b.max.z + 0.03, 0);
  }
  console.assert(new Set(slots.map(s => s.id)).size === cfg.levels * cfg.positions * cfg.depths, `Emplacements manquants : ${cfg.name}`);
  return { group: g, slots, ...r }; // r : { size: [largeur, hauteur, profondeur], pivot? }
}
const rows = (g, mat, len, y, depths, f) => { for (let d = 0; d < depths; d++) { const z = ((depths - 1) / 2 - d) * ROW; for (const o of [-GAP, GAP]) rod(g, mat, ROD, len, 'x', 0, y, z + o); f(d, z); } };

// Consoles vissées au mur. Origine : barres de l'étage du bas ; le mur est à z = -1,45.
function mural({ cfg, t, g, add, paint }) {
  const n = cfg.positions, W = n * t.pitch + 0.3, LH = 2.4, k = Math.max(1, Math.round(W / 4.9));
  const s = new THREE.Shape(); s.moveTo(-1.35, -0.55); s.lineTo(-1.35, 1.5); s.quadraticCurveTo(-1.3, 1.62, -1.15, 1.5); s.lineTo(-0.9, 0.25); s.quadraticCurveTo(-0.8, 0.12, -0.6, 0.12); s.lineTo(0.72, 0.12); s.quadraticCurveTo(0.95, 0.1, 0.92, -0.1); s.quadraticCurveTo(0.85, -0.3, 0.55, -0.32); s.quadraticCurveTo(-0.8, -0.4, -1.35, -0.55);
  for (let i = 0; i <= k; i++) {
    const x = -W / 2 + i * W / k;
    for (let l = 0; l < cfg.levels; l++) { const m = extr(g, paint, s, 0.05, x + 0.03, l * LH, 0, 0.012); m.rotation.y = -Math.PI / 2; }
    if (cfg.levels > 1) box(g, paint, 0.3, (cfg.levels - 1) * LH + 2.2, 0.08, x, (cfg.levels - 1) * LH / 2 + 0.5, -1.4, 0.02);
  }
  for (let l = 0; l < cfg.levels; l++) {
    const y = (cfg.levels - 1 - l) * LH;
    rows(g, M.steel, W + 0.25, y, 1, (d, z) => { for (let p = 0; p < n; p++) add(l, p, d, y, z, [0, 0.25, 2.3]); });
    box(g, M.oak, W + 0.1, 0.42, 0.08, 0, y - 0.42, 0.98, 0.02);
    plate(g, W, 0.3, 0, y - 0.42, 1.026, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#1c1a17'; c.font = `600 ${h * 0.62}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 0; i < n; i++) c.fillText(String(i + 1), ((i + 0.5) * t.pitch + 0.15) * w / W, h / 2);
    }, 140, { cut: true });
  }
  return { size: [W + 0.25, (cfg.levels - 1) * LH + 2.2, 2.4] };
}

// Châssis ouvert : montants aux angles et entre les rangs, une traverse par étage et par côté, deux barres par rang.
function open({ cfg, t, g, add, paint }) {
  const { levels: L, positions: n, depths: R } = cfg, W = n * t.pitch + 0.3, D = t.d + (R - 1) * ROW, up = lift(t, cfg.loaded), H = t.base + (L - 1) * t.lh + (up || t.top), r = t.tube / 2, y0 = t.wheels ? 0.72 : 0.06;
  const bar = (len, axis, x, y, z) => t.square ? box(g, paint, ...{ x: [len, t.tube, t.tube], y: [t.tube, len, t.tube], z: [t.tube, t.tube, len] }[axis], x, y, z, 0.03) : rod(g, paint, r, len, axis, x, y, z);
  const ZP = D / 2 - r, posts = [-ZP, ZP];
  if (!t.wheels) for (let d = 1; d < R; d++) posts.push((R / 2 - d) * ROW); // un montant entre deux rangs
  for (const x of [-W / 2, W / 2]) for (const z of posts) {
    bar(H - y0, 'y', x, (H + y0) / 2, z);
    if (t.wheels) { // roulette pivotante : platine, chape, roue
      box(g, M.steel, 0.42, 0.05, 0.42, x, y0 - 0.02, z, 0.01); for (const o of [-0.13, 0.13]) box(g, M.steel, 0.04, 0.5, 0.26, x + o, 0.45, z + 0.05, 0.02);
      rod(g, M.rubber, 0.29, 0.2, 'x', x, 0.29, z + 0.05); rod(g, M.alu, 0.13, 0.215, 'x', x, 0.29, z + 0.05);
    } else rod(g, M.rubber, r + 0.06, 0.12, 'y', x, 0.06, z);
  }
  for (let l = 0; l < L; l++) {
    const y = t.base + (L - 1 - l) * t.lh;
    for (const x of [-W / 2, W / 2]) { bar(D - t.tube, 'z', x, y, 0); if (t.joints) for (const z of posts) box(g, M.black, 0.34, 0.42, 0.34, x, y, z, 0.07); }
    if (t.joints) for (const z of posts) bar(W, 'x', 0, y, z);
    rows(g, paint, W, y, R, (d, z) => { for (let p = 0; p < n; p++) add(l, p, d, y, z, [0, 0.1, D / 2 + 1.8 - z]); });
    plate(g, tag(cfg, l, 0.26), 0.26, -W / 2, y, ZP + (t.joints ? 0.176 : r + 0.004), text(short(cfg, l), 38, '#1b1b1b', '#e9e7e0'));
  }
  if (t.square) bar(W, 'x', 0, H - r, -ZP);
  if (up) box(g, paint, W + 0.2, 0.16, D + 0.2, 0, H + 0.08, 0, 0.04); // plateau pour l'imprimante
  if (t.wheels) {
    const hx = W / 2 + 0.55; rod(g, M.steel, 0.07, D - 0.8, 'z', hx, H - 0.35, 0); for (const z of [-1, 1]) rod(g, M.steel, 0.07, 0.6, 'x', hx - 0.28, H - 0.35, z * (D / 2 - 0.45));
  }
  return { size: [W + t.tube, H + (up ? 0.16 : 0), D] };
}

// Caisse transparente à couvercle.
function boite({ cfg, t, g, add }) {
  const n = cfg.positions, W = n * t.pitch + 0.3, H = 2.45, D = 2.7 + (cfg.depths - 1) * ROW, e = 0.05, pl = glass(0x8d999b, 0.1, 0.05);
  box(g, pl, W, H, e, 0, H / 2 + 0.05, D / 2, 0); box(g, pl, W, H, e, 0, H / 2 + 0.05, -D / 2, 0);
  for (const s of [-1, 1]) box(g, pl, e, H, D, s * W / 2, H / 2 + 0.05, 0, 0);
  box(g, glass(0x8d999b, 0.22, 0.1), W, 0.07, D, 0, 0.06, 0, 0.03);
  const rim = rr(W + 0.16, D + 0.16, 0.16); rim.holes.push(rr(W - 0.04, D - 0.04, 0.1, THREE.Path));
  extr(g, M.black, rim, 0.08, 0, H + 0.02, 0, 0.012).rotation.x = -Math.PI / 2;
  rows(g, M.steel, W - 0.06, 0.42, cfg.depths, (d, z) => {
    for (const s of [-1, 1]) box(g, M.black, 0.08, 0.3, 1.5, s * (W / 2 - 0.09), 0.36, z, 0.02);
    for (let p = 0; p < n; p++) add(0, p, d, 0.42, z, [0, 2.7, 1.2]);
  });
  const lid = new THREE.Group(); lid.position.set(0, H + 0.13, -D / 2 - 0.05); g.add(lid);
  box(lid, M.black, W + 0.2, 0.09, 0.2, 0, 0.05, 0.1, 0.03); box(lid, M.black, W + 0.2, 0.09, 0.2, 0, 0.05, D, 0.03);
  for (const s of [-1, 1]) box(lid, M.black, 0.2, 0.09, D + 0.1, s * W / 2, 0.05, D / 2 + 0.05, 0.03);
  box(lid, pl, W - 0.1, 0.05, D - 0.1, 0, 0.06, D / 2 + 0.05, 0);
  const clip = phys({ color: 0xd4591c, roughness: 0.4 }); for (const s of [-1, 1]) box(lid, clip, 0.42, 0.42, 0.07, s * W * 0.317, -0.08, D + 0.14, 0.03);
  if (cfg.hum != null) hygro(g, -W / 2 + 0.6, 1.95, D / 2 - 0.1, cfg.temp, cfg.hum);
  plate(g, 0.95, 0.3, W / 2 - 0.7, 0.32, D / 2 + 0.03, text(cfg.name.toUpperCase(), 46, '#17181a', '#f1efe9'));
  const bag = phys({ color: 0xf0efe9, roughness: 0.8 }); for (const [x, a] of [[0.55, 0.3], [1.15, -0.2]]) box(g, bag, 0.55, 0.1, 0.75, -W / 2 + x, 0.15, -0.1, 0.05).rotation.y = a; // déshydratant
  return { size: [W + 0.2, H + 0.2, D + 0.2], pivot: { obj: lid, axis: 'x', open: -1.75 } };
}

// Boîtes imprimées sous un couvercle d'AMS de 1re génération, 4 bobines chacune, autant de boîtes que nécessaire.
function dome({ cfg, t, g: root, add }) {
  const n = cfg.positions, { W, D } = LID, y0 = 0.16, h = TUB - y0, f = D / 2, z0 = (BACK - FEET) / 2, side = (boxes(n) * STEP - 0.06) / 2, light = cfg.color === 'blanc';
  const g = new THREE.Group(); g.position.z = z0; root.add(g); // le bac, en retrait du débord des pieds
  const tub = printed(light ? 0xe4e4e0 : 0x17181a), grain = phys({ color: light ? 0xe4e4e0 : 0x17181a, roughness: 0.42, normalMap: rep(T.grainNormal, 2.6, 1.2), normalScale: new THREE.Vector2(1.6, 1.6) }); // façade imprimée face contre un plateau texturé
  const lids = new THREE.Group(); lids.position.set(0, TUB, -f + 0.08); g.add(lids); // même charnière : les couvercles s'ouvrent ensemble
  for (let k = 0; k < boxes(n); k++) {
    const b = new THREE.Group(), top = new THREE.Group(); b.position.x = top.position.x = (k - (boxes(n) - 1) / 2) * STEP; g.add(b); lids.add(top); cover(top, { ...LID, H: TUB + LID.H - LID.yl, yl: TUB });
    box(b, tub, W, 0.1, D, 0, y0 + 0.05, 0, 0.03); box(b, tub, W, h, 0.1, 0, y0 + h / 2, -f + 0.05, 0.03);
    for (const s of [-1, 1]) {
      box(b, tub, 0.1, h, D, s * (W / 2 - 0.05), y0 + h / 2, 0, 0.03); box(b, grain, W / 2 - 0.008, h, 0.12, s * W / 4, y0 + h / 2, f - 0.06, 0.03);
      box(b, tub, 0.16, 0.36, 1.5, s * (W / 2 - 0.16), 0.42, 0, 0.03); rod(b, M.steel, ROD, W - 0.3, 'x', 0, 0.5, s * GAP);
      box(b, tub, 0.22, 0.14, D + FEET - 0.1, s * 0.95, 0.07, (FEET - 0.1) / 2, 0.03); box(b, tub, 0.3, 0.2, 0.24, s * 0.95, 0.2, f + 0.02, 0.04); // pied en U et ses attaches
    }
    box(b, tub, 2.12, 0.14, 0.22, 0, 0.07, f + FEET - 0.11, 0.03);
    const cap = rod(top, M.white, 0.17, 0.05, 'z', -0.12, 0.13, D - 0.09); cap.rotation.x = -0.35; // pastille qui sert de poignée
    box(b, M.black, 0.2, 0.26, 0.1, 0.16, TUB - 0.04, f + 0.04, 0.03); rod(b, M.steel, 0.055, 0.16, 'x', 0.16, TUB + 0.07, f + 0.08); for (const s of [-1, 1]) rod(b, M.steel, 0.02, 0.01, 'z', 0.16 + s * 0.05, TUB - 0.1, f + 0.092, 12); // loquet
  }
  for (let p = 0; p < n; p++) add(0, p, 0, 0.5, z0, [0, 2.0, 2.4]);
  if (cfg.hum != null) { const q = new THREE.Group(); q.position.set(-side + 0.42, 0.68, f + 0.03); q.scale.setScalar(0.62); g.add(q); hygro(q, 0, 0, 0, cfg.temp, cfg.hum); }
  plate(g, 0.95, 0.24, side - 0.6, 0.72, f + 0.004, text(cfg.name.toUpperCase(), 40, light ? '#17181a' : '#e9e7e0'), 200, { cut: true });
  return { size: sizeOf(cfg), pivot: { obj: lids, axis: 'x', open: -0.9 } };
}

// Armoire vitrée régulée.
function armoire({ cfg, t, g: root, add, paint }) {
  const { levels: L, positions: n, depths: R } = cfg, W = n * t.pitch + 0.45, D = R * ROW + 0.34, P = 2.55, H = L * P + 0.9, F = 0.35, f = 0.16;
  const g = new THREE.Group(); g.position.y = F; root.add(g);
  for (const s of [-1, 1]) box(g, paint, 0.09, H, D, s * (W / 2 - 0.045), H / 2, 0, 0.02);
  box(g, paint, W, 0.55, D, 0, 0.275, 0, 0.03); box(g, paint, W, 0.12, D, 0, H - 0.06, 0, 0.03); box(g, M.inner, W - 0.1, H, 0.06, 0, H / 2, -D / 2 + 0.05, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.2, F, 'y', x * (W / 2 - 0.35), -F / 2, z * (D / 2 - 0.45));
  const door = new THREE.Group(); door.position.set(W / 2 - 0.03, 0.6, D / 2 + 0.03); g.add(door);
  const dh = H - 0.62, frame = rr(W - 0.04, dh, 0.05); frame.holes.push(rr(W - 0.04 - f * 2, dh - f * 2, 0.04, THREE.Path));
  extr(door, paint, frame, 0.1, -W / 2 + 0.03, dh / 2, 0.01, 0.012);
  box(door, glass(0x1c2423, 0.1), W - f * 2, dh - f * 2, 0.04, -W / 2 + 0.03, dh / 2, 0.06, 0);
  rod(door, M.steel, 0.05, 2.2, 'y', -W + 0.24, dh / 2, 0.3); for (const s of [-1, 1]) rod(door, M.steel, 0.035, 0.2, 'z', -W + 0.24, dh / 2 + s * 0.95, 0.2);
  plate(g, 1.5, 0.34, -W / 2 + 1.05, 0.28, D / 2 + 0.006, text(cfg.name.toUpperCase(), 48, '#e9e7e0', '#1d1f21'));
  if (cfg.hum != null) plate(g, 1.7, 0.34, W / 2 - 1.1, 0.28, D / 2 + 0.007, text(`${cfg.hum} %   ${num(+cfg.temp)} °C`, 46, '#9fe0c0', '#050606'), 200, { glow: 1.6 });
  for (const s of [-1, 1]) box(g, glow(cfg.tint || 0xfff1dc, 5, true), 0.04, H - 1, 0.05, s * (W / 2 - 0.13), H / 2 + 0.2, D / 2 - 0.12, 0);
  const pt = new THREE.PointLight(cfg.tint || 0xffecd2, 13, 6.3, 1.6); pt.position.set(0, H * 0.62, D / 2 - 0.35); root.add(pt);
  for (let l = 0; l < L; l++) {
    const y = 0.72 + (L - 1 - l) * P; // étage A en haut
    rows(g, M.steel, W - 0.18, y, R, (d, z) => { for (let p = 0; p < n; p++) add(l, p, d, F + y, z, [0, 0.1, D / 2 + 2.55 - z]); });
    for (const s of [-1, 1]) box(g, M.alu, 0.05, 0.12, D - 0.3, s * (W / 2 - 0.12), y - 0.1, 0, 0);
    plate(g, tag(cfg, l, 0.3), 0.3, -W / 2 + 0.21 + tag(cfg, l, 0.3) / 2, y - 0.28, D / 2 - 0.25, text(short(cfg, l), 44, '#1b1b1b', '#e9e7e0'));
  }
  return { size: [W, F + H, D], pivot: { obj: door, axis: 'y', open: 1.9 } };
}
