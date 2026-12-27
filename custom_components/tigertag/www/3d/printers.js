// Imprimantes Bambu Lab paramétrées, origine au centre de la base. Aspect relevé sur les photos officielles, cotes : CATALOGUE.md.
import * as THREE from 'three';
import { M, phys, glass, glow, reg, box, rod, extr, rr, plate, cut as cutOut, FONT } from './parts.js';
import { CREALITY } from './marques/creality.js';
import { ELEGOO } from './marques/elegoo.js';
import { ANYCUBIC } from './marques/anycubic.js';
import { FLASHFORGE } from './marques/flashforge.js';
import { SNAPMAKER } from './marques/snapmaker.js';
import { PRUSA } from './marques/prusa.js';
import { FLSUN } from './marques/flsun.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), BOX = ['ams2', 'ams1', 'ht', 'sunlu'];
const GREY = 0x7c7e7d, DARK = 0x46484b, SILVER = 0xd2d4d5;
// face : 'cadre' (porte encadrée par la coque) ou 'verre' (façade tout en verre) ; win : fenêtre latérale [hauteur, largeur, distance au toit] ; dark : plateau sombre et lisse au lieu du doré texturé
const BAMBU = {
  p2s:    { name: 'P2S', W: 3.92, D: 4.06, H: 4.78, shell: GREY, face: 'cadre', logo: true, ams: BOX },
  x2d:    { name: 'X2D', W: 3.92, D: 4.06, H: 4.78, shell: DARK, face: 'cadre', win: [1.05, 3.1, 0.3], nozzles: 2, ams: BOX },
  p1s:    { name: 'P1S', W: 3.89, D: 3.89, H: 4.57, shell: DARK, face: 'cadre', logo: true, lcd: true, ams: BOX },
  x1c:    { name: 'X1C', W: 3.89, D: 3.89, H: 4.57, shell: 0xe2e4e6, face: 'cadre', logo: true, dark: true, ams: BOX },
  h2s:    { name: 'H2S', W: 4.92, D: 5.14, H: 6.26, shell: SILVER, face: 'verre', logo: true, ams: BOX },
  h2d:    { name: 'H2D', W: 4.92, D: 5.14, H: 6.26, shell: SILVER, face: 'verre', win: [3.0, 3.6, 0.62], nozzles: 2, ams: BOX },
  h2c:    { name: 'H2C', W: 4.92, D: 5.14, H: 6.26, shell: DARK, face: 'verre', win: [3.0, 3.6, 0.62], nozzles: 2, ams: BOX },
  h3c:    { name: 'H3C', W: 4.93, D: 5.71, H: 5.87, shell: SILVER, face: 'cadre', win: [1.35, 4.7, 0.3], tools: 9, ams: ['h3'] },
  p3c:    { name: 'P3C', W: 4.13, D: 5.38, H: 5.40, shell: GREY, face: 'cadre', logo: true, tools: 7, ams: ['p3'] },
  a1:     { name: 'A1', W: 4.65, D: 4.10, H: 4.30, col: [0.27, 0.3], bed: 2.56, open: true, dark: true, ams: ['lite', 'ams2', 'ht'] },
  a2l:    { name: 'A2L', W: 5.44, D: 5.29, H: 5.05, col: [0.27, 0.3], bed: 3.3, open: true, brace: true, ams: ['lite', 'ams2', 'ht'] },
  a1mini: { name: 'A1 mini', W: 3.47, D: 3.15, H: 3.65, rise: 0.4, col: [0.27, 0.3], bed: 1.8, open: true, dark: true, mono: true, ams: ['lite', 'ams2', 'ht'] },
};
export const BRANDS = { 'Bambu Lab': BAMBU, Creality: CREALITY, Elegoo: ELEGOO, Anycubic: ANYCUBIC, FlashForge: FLASHFORGE, Snapmaker: SNAPMAKER, Prusa: PRUSA, FLSun: FLSUN };
export const PRINTERS = Object.assign({}, ...Object.values(BRANDS));

const shellMat = color => { const m = M.shell.clone(); m.color.set(color); m.metalness = 0.4; m.roughness = 0.5; return m; };
const CAB = phys({ color: 0x0d0e0f, roughness: 0.6 }), PEI = M.gold.clone(), FLAT = phys({ color: 0x26282b, roughness: 0.55 }), STONE = phys({ color: 0x8b8f93, roughness: 0.42 }); PEI.color.set(0x6f5a35); PEI.metalness = 0.35;
const cut = (...a) => { const m = cutOut(...a); m.material.alphaTest = 0.15; return m; }; // seuil bas : les petits textes restent lisibles de loin
const plateMat = t => t.dark ? FLAT : PEI;
// logo et nom sous le logo, comme sur les flancs
const SIDE_LOGO = (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#121315'; const u = h * 0.5, x = w / 2 - u / 2; for (const p of [[[0, 0], [0.46, 0], [0.46, 0.62], [0, 0.82]], [[0, 0.93], [0.46, 0.73], [0.46, 1.45], [0, 1.45]], [[0.54, 0], [1, 0], [1, 0.72], [0.54, 0.52]], [[0.54, 0.63], [1, 0.83], [1, 1.45], [0.54, 1.45]]]) { c.beginPath(); p.forEach(([a, b]) => c.lineTo(x + a * u, 4 + b * u)); c.fill(); } c.font = `600 ${h * 0.21}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Bambu Lab', w / 2, h * 0.88); };
const BADGE = (name, color) => (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = color; c.textBaseline = 'middle'; c.textAlign = 'right'; c.font = `700 ${h * 0.92}px ${FONT}`; c.fillText(name, w - 2, h * 0.54); }; // sans le petit « Bambu Lab » : illisible à distance normale
const HANDLE = (c, w, h) => { c.fillStyle = '#e9e9e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#3c3f42'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${h * 0.62}px ${FONT}`; c.fillText('Bambu Lab', w / 2, h * 0.54); };
// ce qu'on devine derrière la vitre d'un flanc : poutre ajourée en haut, filtre à ailettes en bas
const WINDOW = tall => (c, w, h) => { c.fillStyle = '#08090a'; c.fillRect(0, 0, w, h); const q = tall ? h * 0.38 : h; c.strokeStyle = '#2b2e31'; c.lineWidth = w * 0.012; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * (0.08 + i * 0.14), q * 0.62); c.lineTo(w * (0.15 + i * 0.14), q * 0.38); c.lineTo(w * (0.22 + i * 0.14), q * 0.62); c.stroke(); } c.fillStyle = '#25282a'; c.fillRect(w * 0.05, q * 0.32, w * 0.9, q * 0.06); c.fillRect(w * 0.05, q * 0.62, w * 0.9, q * 0.09); c.fillStyle = '#4a4e52'; c.fillRect(w * 0.05, q * 0.8, w * 0.9, q * 0.025); if (tall) { c.fillStyle = '#1b1d1f'; for (let i = 0; i < 16; i++) c.fillRect(w * (0.1 + i * 0.05), h * 0.48, w * 0.022, h * 0.42); } c.fillStyle = '#d8dcde'; c.textAlign = 'center'; c.font = `600 ${w * 0.045}px ${FONT}`; c.fillText('Bambu Lab', w / 2, w * 0.07); };
const screenOn = (p, k, x, y, z) => { const s = plate(p, 1.2, 0.68, x, y, z, () => {}, 400, { glow: 1.25 }); s.scale.setScalar(k); s.material.specularIntensity = 0.35; return s; };

function toolhead(p, body, face, nozzles = 1) {
  const h = new THREE.Group(); p.add(h);
  box(h, body, 0.66, 0.78, 0.5, 0, 0, 0.1, 0.07); box(h, face, 0.6, 0.62, 0.08, 0, 0.04, 0.36, 0.05); rod(h, M.gloss, 0.2, 0.03, 'z', 0, 0.08, 0.4); rod(h, face, 0.14, 0.035, 'z', 0, 0.08, 0.402, 24);
  box(h, M.black, 0.42, 0.16, 0.34, 0.12 * (nozzles - 1), -0.42, 0.12, 0.04); box(h, M.alu, 0.2 * nozzles, 0.1, 0.2, 0.13 * (nozzles - 1), -0.46, 0.1, 0.02);
  for (let i = 0; i < nozzles; i++) { const nz = reg(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 24), M.copper)); nz.rotation.x = Math.PI; nz.position.set(i * 0.26, -0.55 + i * 0.03, 0.1); h.add(nz); }
  return h;
}

function closed(t, g) {
  const { W, D, H } = t, y0 = 0.14, top = y0 + H, hw = W / 2, hd = D / 2, r = 0.2, w = 0.13, glassy = t.face === 'verre', shell = shellMat(t.shell), out = {}, light = t.shell === DARK || glassy;
  // coque : plan en U ouvert devant, extrudé en hauteur ; montant de gauche étroit, montant de droite large et plus arrondi
  const cl = glassy ? 0.28 : 0.2, cr = glassy ? 0.46 : 0.36, rf = 0.3, fw = W - cl - cr, fx = (cl - cr) / 2;
  const s = new THREE.Shape(); s.moveTo(-hw + cl, hd); s.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI); s.lineTo(-hw, -hd + rf); s.absarc(-hw + rf, -hd + rf, rf, Math.PI, Math.PI * 1.5); s.lineTo(hw - rf, -hd); s.absarc(hw - rf, -hd + rf, rf, -Math.PI / 2, 0); s.lineTo(hw, hd - rf); s.absarc(hw - rf, hd - rf, rf, 0, Math.PI / 2); s.lineTo(hw - cr, hd); s.lineTo(hw - cr, hd - 0.2); s.lineTo(hw - w, hd - 0.36); s.lineTo(hw - w, -hd + w); s.lineTo(-hw + w, -hd + w); s.lineTo(-hw + w, hd - 0.36); s.lineTo(-hw + cl, hd - 0.2);
  extr(g, shell, s, H - 0.04, 0, top - 0.02, 0, 0.018).rotation.x = Math.PI / 2;
  const band = glassy ? 0.86 : t.tools ? 0.66 : 0.6, low = glassy ? 0.1 : 0.26; // bandeau au-dessus de la porte, traverse en dessous
  if (!glassy) { box(g, shell, fw + 0.04, low + 0.05, 0.24, fx, y0 + low / 2 + 0.025, hd - 0.115, 0.01); box(g, shell, fw + 0.04, band + 0.05, 0.24, fx, top - band / 2 - 0.025, hd - 0.115, 0.01); }
  else { box(g, M.gloss, fw + 0.02, band + 0.05, 0.2, fx, top - band / 2 - 0.025, hd - 0.1, 0.01); box(g, M.black, W + 0.06, 0.08, D + 0.06, 0, y0 + 0.02, 0, 0.03); }
  const iw = W - 2 * w, inz = -hd + w + 0.03;
  box(g, CAB, iw, H - 0.1, 0.05, 0, y0 + H / 2, inz, 0); box(g, CAB, iw, 0.06, D - 0.3, 0, y0 + 0.16, 0, 0);
  for (const q of [-1, 1]) box(g, CAB, 0.03, H - 0.2, D - 0.35, q * (iw / 2 - 0.02), y0 + H / 2, -0.05, 0);
  box(g, M.black, 1.0, H * 0.5, 0.3, -iw * 0.24, y0 + H * 0.42, inz + 0.17, 0.12); box(g, M.black, 0.7, 0.7, 0.4, iw * 0.24, y0 + H * 0.55, inz + 0.2, 0.1); // gaine d'air et goulotte de purge, au fond
  // toit : cadre, vitré sauf sous une tour AMS
  const roof = rr(W - 0.06, D - 0.06, 0.2); roof.holes.push(rr(W - 0.62, D - 0.7, 0.14, THREE.Path)); extr(g, M.black, roof, 0.04, 0, top, 0, 0.012).rotation.x = -Math.PI / 2;
  if (!t.tools) box(g, glass(0x0d0e10, 0.6), W - 0.6, 0.03, D - 0.68, 0, top + 0.03, 0, 0);
  if (glassy) box(g, M.black, 1.1, 0.12, 0.36, -0.15, top + 0.05, hd - 0.36, 0.05);
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(g, M.rubber, 0.17, y0 + 0.02, 'y', x * (hw - 0.41), y0 / 2, z * (hd - 0.43));
  // passages de main en bas des flancs
  const grip = new THREE.Shape(); [[-0.8, 0], [-0.62, 0.17], [0.62, 0.17], [0.8, 0]].forEach(q => grip.lineTo(...q)); for (const q of [-1, 1]) extr(g, M.rubber, grip, 0.01, q * (hw + 0.011), y0 + 0.02, -0.1, 0).rotation.y = Math.PI / 2;

  // porte : verre presque noir, à fleur, liseré opaque
  const smoked = glass(0x050607, 0.52), dh = H - band - low, dy = y0 + low + dh / 2, z = hd + 0.012, fr = rr(fw, dh, 0.03); fr.holes.push(rr(fw - 0.2, dh - 0.16, 0.05, THREE.Path));
  const door = out.door = new THREE.Group(), leaf = new THREE.Group(); door.position.set(fx - fw / 2, 0, z); leaf.position.set(fw / 2 - fx, 0, -z); door.add(leaf); g.add(door); // charnière à gauche, poignée à droite
  extr(leaf, M.gloss, fr, 0.024, fx, dy, z, 0); box(leaf, smoked, fw - 0.18, dh - 0.14, 0.02, fx, dy, z, 0);
  const ex = fx + fw / 2; // bord de la porte, côté poignée
  if (t.tools) box(leaf, M.black, 0.14, 1.15, 0.14, ex - 0.12, dy + 0.05, z + 0.1, 0.05);
  else if (glassy) box(leaf, M.black, 0.12, 1.1, 0.1, ex - 0.08, y0 + H * 0.47, z + 0.06, 0.04);
  else { box(leaf, M.white, 0.5, 0.17, 0.09, ex - 0.18, y0 + H * 0.52, z + 0.06, 0.08); plate(leaf, 0.38, 0.09, ex - 0.18, y0 + H * 0.52, z + 0.107, HANDLE, 300); }
  cut(g, 1.6, 0.25, ex - 0.85, top - 0.22, hd + 0.014, BADGE(t.name === 'X1C' ? 'X1-Carbon' : t.name, light ? '#e2e5e7' : '#2b2d30'));
  if (glassy) out.screen = screenOn(g, 1.02, -hw + cl + 0.68, top - 0.44, hd + 0.012);
  else {
    const sc = new THREE.Group(); g.add(sc);
    if (t.lcd) { sc.position.set(-hw + 0.98, top - 0.1, hd + 0.08); sc.rotation.x = -0.2; box(sc, STONE, 1.5, 0.42, 0.12, 0, 0, 0, 0.05); box(sc, M.gloss, 0.92, 0.34, 0.02, -0.25, 0, 0.056, 0); out.screen = screenOn(sc, 0.46, -0.25, 0, 0.07); out.screen.scale.x = 0.7; rod(sc, M.black, 0.15, 0.03, 'z', 0.48, 0, 0.06); rod(sc, STONE, 0.06, 0.04, 'z', 0.48, 0, 0.065, 20); }
    else { sc.position.set(-hw + 0.92, top + (t.tools ? -0.14 : 0.02), hd + 0.16); sc.rotation.x = t.tools ? -0.12 : -0.22; box(sc, STONE, 1.5, 0.88, 0.1, 0, 0, -0.015, 0.05); box(sc, M.gloss, 1.47, 0.85, 0.1, 0, 0, 0, 0.05); out.screen = screenOn(sc, 1.12, 0, 0, 0.052); box(g, STONE, 0.24, 0.24, 0.2, -hw + 1.55, top - 0.18, hd + 0.05, 0.08); }
  }
  for (const q of t.logo || t.tools ? [-1, 1] : [1]) {
    if (t.win) { const [h, d, off] = t.win, y = top - off - h / 2, m = extr(g, M.gloss, rr(d, h, 0.16), 0.012, q * (hw + 0.004), y, 0, 0.006); m.rotation.y = q * Math.PI / 2; plate(g, d - 0.16, h - 0.16, q * (hw + 0.024), y, 0, WINDOW(h > 2), 160).rotation.y = q * Math.PI / 2; }
    if (t.logo) { const k = H / 4.78; cut(g, 1.5 * k, k, q * (hw + 0.021), y0 + H * 0.55, 0, SIDE_LOGO, 220).rotation.y = q * Math.PI / 2; }
  }

  // mécanique CoreXY : le plateau descend, le portique et la tête se déplacent
  const gy = top - (t.tools ? 2.5 : glassy ? 1.5 : 0.8), rx = hw - 0.34;
  for (const q of [-1, 1]) { rod(g, M.steel, 0.045, D - 0.5, 'z', q * rx, gy, 0); for (const z of [-1, 1]) rod(g, M.inner, 0.1, 0.14, 'y', q * rx, gy + 0.13, z * (hd - 0.55)); }
  for (const [x, z] of [[-1, 1.2], [1, 1.2], [0, -hd + 0.41]]) rod(g, M.steel, 0.05, H - 1.4, 'y', x * (hw - 0.46), y0 + H / 2 - 0.25, z);
  const bridge = new THREE.Group(); bridge.position.y = gy; g.add(bridge);
  for (const z of [-0.13, 0.13]) rod(bridge, M.steel, 0.04, W - 0.72, 'x', 0, 0, z);
  for (const q of [-1, 1]) box(bridge, M.black, 0.26, 0.24, 0.5, q * (rx - 0.04), 0, 0, 0.04);
  const face = phys({ color: 0x7d8185, roughness: 0.4 }), head = toolhead(bridge, M.black, face, t.nozzles), bed = new THREE.Group(); g.add(bed);
  const bs = Math.min(W - 1.36, 3.4); box(bed, plateMat(t), bs, 0.02, bs + 0.06, 0, -0.01, 0.12, 0); box(bed, M.black, bs + 0.06, 0.1, bs + 0.06, 0, -0.075, 0.1, 0.03); box(bed, STONE, bs + 0.06, 0.1, 0.03, 0, -0.075, bs / 2 + 0.14, 0.01);
  if (glassy || t.tools) rod(bed, phys({ color: 0x9fb4cc, metalness: 0.9, roughness: 0.25 }), 0.045, bs - 0.1, 'x', 0, -0.24, bs / 2 + 0.1); box(bed, M.alu, W - 0.82, 0.08, 0.35, 0, -0.18, 1.2, 0.02);
  out.docks = [];
  for (let i = 0; i < (t.tools || 0); i++) { // têtes en attente derrière le haut de la porte, chacune avec son filament
    const x = (i - (t.tools - 1) / 2) * (W - 1.0) / t.tools, z = hd - 0.62, y = gy + 0.5, d = new THREE.Group(); d.position.set(x, y, z); g.add(d);
    box(g, M.black, 0.36, 0.62, 0.3, x, y + 0.72, z - 0.1, 0.05); box(g, glow(0xdfeaff, 3, true), 0.1, 0.05, 0.02, x, y + 0.55, z + 0.06, 0);
    box(d, M.black, 0.3, 0.44, 0.3, 0, 0.1, 0, 0.05); box(d, face, 0.22, 0.24, 0.04, 0, 0.1, 0.16, 0.02); box(d, M.alu, 0.1, 0.12, 0.12, 0, -0.18, 0, 0.02);
    out.docks.push({ obj: d, at: V(x, y + 0.34, z) });
  }
  box(g, glow(0xf4f8ff, 9, true), 0.03, 0.06, D * 0.54, -iw / 2 + 0.03, gy + 0.3, 0.2, 0); box(g, glow(0xf4f8ff, 9, true), W * 0.6, 0.05, 0.03, 0, gy + 0.42, hd - 0.28, 0);
  const pl = new THREE.PointLight(0xeef4ff, 14, W * 0.95, 1.7); pl.position.set(-0.9, gy + 0.05, hd - 0.58); g.add(pl);
  return Object.assign(out, {
    top, bed, seat: V(0, top + (t.tools ? -0.3 : 0.06), t.tools ? 0 : -0.35),
    // du dos de l'AMS au dos de l'imprimante, puis à l'intérieur
    inlet: [V(1.35, top + 0.5, -hd - 0.27), V(1.75, top - 0.35, -hd - 0.42), V(1.3, top - 1.1, -hd - 0.24), V(1.1, top - 0.95, -hd + 0.3)], arch: top - 0.2,
    room: gy - 1 - y0, // course du plateau dessiné
    pose(x, z, h) { bed.position.y = gy - 0.6 - h; head.position.x = x; bridge.position.z = z - 0.1; }, mouth: () => V(head.position.x, gy + 0.34, bridge.position.z + 0.1),
  });
}

function opened(t, g) { // série A : le plateau avance et recule, la poutre monte
  const { W, D, H, bed: b } = t, pale = phys({ color: 0xd9dbdd, roughness: 0.42 }), alu = phys({ color: 0xc4c8cb, metalness: 0.6, roughness: 0.4 }), dark = phys({ color: 0x3f4347, roughness: 0.45 });
  const bw = W * 0.74, bd = D * 0.8, cz = -D * 0.17, zn = cz + 0.62, by = 0.78, cols = t.mono ? [W * 0.36] : [-W * 0.33, W * 0.33];
  // socle : une dalle épaisse de l'avant jusqu'aux colonnes, sur un soubassement noir
  const z1 = bd / 2 + 0.05, sd = z1 - cz - 0.05, sw = t.mono ? 1.56 : bw, sx = t.mono ? -0.42 : 0; box(g, pale, sw, 0.42, sd, sx, 0.31, z1 - sd / 2, 0.1); box(g, M.rubber, sw - 0.2, 0.1, sd - 0.2, sx, 0.07, z1 - sd / 2, 0.03);
  if (t.mono) box(g, pale, W * 0.5, 0.46, 1.15, W * 0.25, 0.33, bd / 2 - 0.75, 0.1); box(g, dark, t.mono ? bw * 0.9 : W * 0.8, 0.3, 0.56, t.mono ? 0.2 : 0, 0.24, cz, 0.06);
  for (const x of cols) { box(g, alu, 0.42, H - 0.35, 0.48, x, 0.3 + (H - 0.35) / 2, cz, 0.07); box(g, M.black, 0.07, H - 1.1, 0.02, x + (t.mono ? 0 : x < 0 ? 0.12 : -0.12), 0.6 + (H - 0.9) / 2, cz + 0.236, 0); box(g, dark, 0.52, 0.55, 0.6, x, 0.4, cz, 0.08); box(g, STONE, 0.48, 0.3, 0.52, x, H - 0.13, cz, 0.06); }
  if (!t.mono) box(g, alu, W * 0.66 - 0.3, 0.22, 0.4, 0, H - 0.13, cz, 0.04);
  if (t.brace) for (const x of cols) { const a = V(x, H * 0.72, cz - 0.15), e = V(x, 0.4, -D / 2 + 0.3), m = rod(g, dark, 0.09, a.distanceTo(e), 'y', 0, 0, 0); m.position.copy(a).lerp(e, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), e.clone().sub(a).normalize()); box(g, dark, 0.46, 0.3, 0.6, x, 0.24, -D / 2 + 0.4, 0.06); }
  const arm = new THREE.Group(); arm.position.z = cz + 0.38; g.add(arm);
  const al = W - 0.95, ax = -0.1, bx = ax + al / 2 + 0.05;
  box(arm, alu, al, 0.28, 0.2, ax, 0, 0, 0.03); box(arm, M.steel, al - 0.5, 0.07, 0.05, ax, 0, 0.11, 0.01);
  box(arm, pale, 0.74, 0.6, 0.56, bx, 0.02, 0.0, 0.07); rod(arm, pale, 0.07, 0.42, 'x', bx - 0.12, 0.42, 0.05, 18); box(arm, pale, 0.12, 0.2, 0.12, bx + 0.06, 0.36, 0.05, 0.03); cut(arm, 0.6, 0.18, bx - 0.02, 0.12, 0.284, BADGE(t.name.split(' ')[0], '#33363a'));
  box(arm, dark, 0.3, 0.32, 0.3, ax - al / 2, 0, 0, 0.05); box(arm, dark, 0.12, 0.34, 0.14, ax - al / 2, -0.28, 0.06, 0.03).rotation.z = -0.2; box(arm, dark, 0.52, 0.12, 0.34, ax - al / 2 + 0.12, -0.46, 0.14, 0.03); // essuie-buse
  // tête haute : corps clair, buse laiton au centre, coupe-fil au-dessus, étrier à droite
  const head = new THREE.Group(), bed = new THREE.Group(); arm.add(head); head.position.z = 0.2; bed.position.y = by; g.add(bed);
  box(head, pale, 0.6, 0.86, 0.42, 0, 0.14, 0.12, 0.05); rod(head, M.black, 0.15, 0.03, 'z', 0, 0.2, 0.33); rod(head, M.gold, 0.1, 0.04, 'z', 0, 0.2, 0.335, 20); rod(head, M.black, 0.04, 0.045, 'z', 0, 0.2, 0.34, 16);
  box(head, STONE, 0.24, 0.5, 0.36, 0.38, 0.32, 0.02, 0.04); rod(head, pale, 0.1, 0.3, 'y', 0, 0.7, 0.1, 24); rod(head, STONE, 0.07, 0.2, 'y', 0, 0.94, 0.1, 24); rod(head, pale, 0.1, 0.16, 'y', 0.36, 0.64, 0.02, 24);
  box(head, dark, 0.7, 0.16, 0.4, 0.04, -0.36, 0.1, 0.05); const nz = reg(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 24), M.copper)); nz.rotation.x = Math.PI; nz.position.set(0, -0.54, 0.1); head.add(nz);
  box(bed, plateMat(t), b, 0.02, b, 0, -0.01, 0, 0); box(bed, M.black, b + 0.06, 0.05, b + 0.06, 0, -0.045, 0, 0.02); box(bed, alu, b + 0.02, 0.06, b + 0.02, 0, -0.1, 0, 0.02); box(bed, dark, b * 0.5, 0.1, b * 0.8, 0, -0.17, 0, 0.02);
  const sc = new THREE.Group(); sc.position.set(t.mono ? 0.98 : sw / 2 - 0.36, t.mono ? 0.52 : 0.62, t.mono ? bd / 2 - 0.06 : z1 - 0.08); sc.rotation.x = t.mono ? -0.8 : -0.75; g.add(sc); box(sc, STONE, 1.06, 0.68, 0.1, 0, 0, -0.012, 0.05); box(sc, M.gloss, 1.03, 0.65, 0.1, 0, 0, 0, 0.05);
  const screen = screenOn(sc, 0.78, 0, 0, 0.052), wire = () => { const m = reg(new THREE.Mesh(new THREE.BufferGeometry(), M.rubber)); g.add(m); return m; }, cable = wire(), drop = wire(), bend = (m, r, n, ...q) => { m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n, r, 8); };
  const mouth = () => V(head.position.x, arm.position.y + 1.0, arm.position.z + 0.3);
  return {
    top: H, bed, screen, docks: [], seat: null, inlet: [V(-W * 0.62, H + 0.1, cz - 0.8), V(-W * 0.4, H + 0.9, cz - 0.2)], arch: H + 1.0, mouth,
    pose(x, z, h) {
      arm.position.y = by + h + 0.6; head.position.x = x; bed.position.z = zn - z;
      const ay = arm.position.y, az = arm.position.z, m = V(x + 0.36, ay + 0.7, az + 0.22), e = V(bx + 0.24, ay + 0.3, az - 0.05), k = Math.min(1.5, 0.75 + (e.x - m.x) * 0.45);
      // penché vers l'avant : passe devant une bobine externe posée sur le portique
      bend(cable, 0.03, 40, m, m.clone().lerp(e, 0.1).add(V(0, k * 0.72, 0.5)), m.clone().lerp(e, 0.48).add(V(0, k + 0.1, 0.85)), m.clone().lerp(e, 0.9).add(V(0, k * 0.72, 0.5)), e);
      bend(drop, 0.045, 20, V(bx + 0.28, ay - 0.2, az - 0.1), V(bx + 0.36, ay * 0.6, az - 0.2), V(bx + 0.34, 0.5, cz - 0.2), V(bx, 0.24, cz - 0.24));
    },
  };
}

export function buildPrinter(id) {
  const t = PRINTERS[id], group = new THREE.Group(), r = (t.build || (t.open ? opened : closed))(t, group); r.pose(0, 0, 0);
  return { group, t, ...r };
}
