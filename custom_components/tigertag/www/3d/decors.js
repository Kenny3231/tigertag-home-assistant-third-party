// Décor à poser : cartons, plantes, tapis, caissons, étagères murales… Même forme que les objets de gear.js, plus « decor ». 1 unité = 100 mm.
// Origine : au sol, centre de l'emprise, face vers +z ; au mur, centre de l'objet, dos en z = 0.
// free : se pose par terre, sur un meuble ou un rangement ; floor : seulement par terre ; flat : tapis, ne gêne personne ; top : on pose des objets et des bobines dessus ; grow : tailles possibles
import * as THREE from 'three';
import * as T from './textures.js';
import { M, FONT, phys, rep, box, rod, glow, plate, glass, reg, cable } from './parts.js';
import { tl, num } from './i18n.js';

const V = (x, y) => new THREE.Vector2(x, y), plastic = c => phys({ color: c, roughness: 0.45 });
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647; // tirage propre à l'objet : il garde le même aspect quand on le redessine
const own = (base, hex, c0) => { if (hex === c0) return base; const m = base.clone(); m.color.set(hex); return m; }; // matière d'origine, ou la même teintée
const RED = 0xb3261e, YEL = 0xd99a12, BLU = 0x1f5fa8, ORA = 0xd8601a, ZINC = phys({ color: 0x8e949a, metalness: 0.85, roughness: 0.42 });

// Logo et nom TigerSystem imprimés à une encre : sombre sur un carton clair, claire sur un carton foncé. Sans l'image, le carton reste nu.
const tiger = await T.image('assets/logo_tigersystem.webp'), inks = {};
const ink = light => inks[light] ??= phys({ transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, map: T.label(1024, 384, (c, w, h) => {
  c.beginPath(); c.roundRect(0, 0, h, h, h * 0.14); c.save(); c.clip(); c.drawImage(tiger, 0, 0, h, h); c.restore();
  c.fillStyle = light ? '#fff' : '#000'; c.textBaseline = 'middle'; for (const [t, y] of [['Tiger', 0.3], ['System', 0.72]]) { c.font = `700 ${h * 0.44}px ${FONT}`; c.fillText(t, h * 1.12, h * y, w - h * 1.14); }
  const d = c.getImageData(0, 0, w, h), p = d.data, v = light ? 235 : 14; // l'encre couvre le noir du logo (ou son blanc), le reste laisse voir le carton
  for (let i = 0; i < p.length; i += 4) { const k = i / 4 % w < h ? (light ? p[i] : 255 - p[i]) / 255 : 1; p[i + 3] *= k * 0.95; p[i] = p[i + 1] = p[i + 2] = v; } c.putImageData(d, 0, 0);
}) });
function carton(g, { color }) {
  box(g, phys({ color, roughness: 0.85, map: T.kraftMap }), 3.1, 1.5, 3.4, 0, 0.75, 0, 0.03);
  box(g, phys({ color: 0xc9b089, roughness: 0.6 }), 0.5, 0.012, 3.42, 0, 1.505, 0, 0); // ruban adhésif
  if (tiger) { const c = new THREE.Color(color), m = ink(c.r * 0.3 + c.g * 0.6 + c.b * 0.1 < 0.12); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), m), a = i * Math.PI / 2, d = (i % 2 ? 1.55 : 1.7) + 0.004; p.position.set(Math.sin(a) * d, 0.75, Math.cos(a) * d); p.rotation.y = a; p.receiveShadow = true; g.add(p); } }
}
function plant(g, { color }) {
  const rnd = dice(7), pot = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 1.9, 48), phys({ color, roughness: 0.8 })); pot.position.y = 0.95; pot.castShadow = pot.receiveShadow = true; g.add(pot); rod(g, phys({ color: 0x2b1d14, roughness: 1 }), 1.05, 0.04, 'y', 0, 1.9, 0, 32);
  const leaf = new THREE.PlaneGeometry(1, 1, 6, 14), a = leaf.attributes.position; // feuille lancéolée qui retombe
  for (let i = 0; i < a.count; i++) { const v = a.getY(i) + 0.5, u = a.getX(i) * 2, w = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.05)) ** 0.8 * 0.34; a.setXYZ(i, u * w, v * 4.6 - v * v * 1.1, v * v * 2.1 + Math.abs(u) * w * 0.35); } leaf.computeVertexNormals();
  const mats = [0x2f5c33, 0x3c6e3a, 0x274d2d].map(c => phys({ color: c, roughness: 0.45, clearcoat: 0.25, side: THREE.DoubleSide }));
  for (let i = 0; i < 17; i++) { const m = new THREE.Mesh(leaf, mats[i % 3]); m.position.y = 1.8; m.rotation.set(-0.1 + rnd() * 0.45, i * 2.4, 0, 'YXZ'); m.scale.setScalar(0.72 + rnd() * 0.42); m.castShadow = m.receiveShadow = true; g.add(m); }
}
// tapis tissé : corps, face tissée, franges
function rug(g, { color }) {
  const w = 22, d = 13; box(g, plastic(0x8d8674), w, 0.12, d, 0, 0.06, 0, 0.05);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, d - 0.16), phys({ color, map: T.rugMap(), roughness: 1, normalMap: rep(T.weaveNormal(), w, d), normalScale: V(0.9, 0.9), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  top.rotation.x = -Math.PI / 2; top.position.set(0, 0.122, 0); top.receiveShadow = true; g.add(top);
  const fm = phys({ map: T.fringeMap(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, d - 0.3), fm); f.rotation.x = -Math.PI / 2; f.scale.x = s; f.position.set(s * (w / 2 + 0.4), 0.05, 0); f.receiveShadow = true; g.add(f); }
}
function standMat(g, { color }) { // tapis antifatigue à picots
  box(g, phys({ color, roughness: 0.85, normalMap: rep(T.bumpNormal(), 34, 12), normalScale: V(1.4, 1.4) }), 17, 0.1, 6, 0, 0.05, 0, 0.045); box(g, phys({ color: 0x1d2023, roughness: 0.9 }), 17.5, 0.04, 6.5, 0, 0.02, 0, 0.02);
}
const drawers = (n, h, body, front) => (g, { color, color2 }) => {
  const w = 4, d = 5, mat = own(body[0], color, body[1]), face = own(front[0], color2, front[1]), k = h / n, fz = d / 2; box(g, mat, w, h, d, 0, h / 2 + 0.3, 0, 0.05);
  box(g, M.inner, w - 0.08, h - 0.1, 0.04, 0, h / 2 + 0.3, fz, 0.01); // fond sombre : les jeux entre tiroirs se voient
  for (let i = 0; i < n; i++) { const y = 0.3 + k * (i + 0.5); box(g, face, w - 0.2, k - 0.12, 0.12, 0, y, fz + 0.04, 0.04); box(g, M.inner, w * 0.5, 0.2, 0.04, 0, y + k * 0.28, fz + 0.1, 0.01); box(g, M.alu, w * 0.5, 0.035, 0.08, 0, y + k * 0.28 - 0.1, fz + 0.1, 0.01); } // poignée creusée
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) rod(g, M.rubber, 0.14, 0.1, 'x', dx * (w / 2 - 0.5), 0.15, dz * (d / 2 - 0.6), 16); // roulettes
  rod(g, M.steel, 0.07, 0.04, 'z', w / 2 - 0.5, 0.3 + k * (n - 0.5) - 0.05, fz + 0.11, 14); // serrure
};
// corbeille ajourée : paroi perforée, jonc, fond
function bin(g, { color }) {
  const holes = T.label(32, 32, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#000'; for (const [a, b] of [[8, 8], [24, 24]]) { c.beginPath(); c.arc(a, b, 5.5, 0, 7); c.fill(); } }, false); holes.wrapS = holes.wrapT = THREE.RepeatWrapping;
  g.add(reg(new THREE.Mesh(new THREE.LatheGeometry([V(0.5, 0.1), V(0.62, 1.6)], 48), phys({ color, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide, alphaMap: rep(holes, 28, 12), alphaTest: 0.5 })))); rod(g, M.black, 0.5, 0.06, 'y', 0, 0.09, 0, 40);
  const r = reg(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 48), M.black)); r.rotation.x = Math.PI / 2; r.position.y = 1.6; g.add(r);
}
function shelf(g) { // étagère garnie : livres et petite plante
  const rnd = dice(3), C = [0x7a2e24, 0xd8cfbb, 0x24465c, 0x3d5a40, 0xc08a3a, 0x2a2b2e, 0x8c8f93]; let u = -2.8; box(g, M.oak, 6.4, 0.3, 2.2, 0, -1.8, 1.1, 0.04);
  for (let i = 0; i < 11; i++) { const w = 0.2 + rnd() * 0.22, h = 1.7 + rnd() * 0.7; box(g, plastic(C[Math.floor(rnd() * C.length)]), w, h, 1.5, u + w / 2, h / 2 - 1.65, 1.1, 0.02); u += w + 0.01; }
  const p = new THREE.Group(); p.position.set(1.8, -1.65, 1.2); p.scale.setScalar(0.42); g.add(p); plant(p, { color: 0xd9d4ca });
}
function bins(g) { // étagère : casier à petites pièces
  const cols = [ORA, BLU, YEL, RED].map(plastic).concat(M.alu), clear = phys({ color: 0xa8c6d8, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false });
  box(g, M.powder, 6.6, 0.16, 2.8, 0, -2, 1.4, 0.03); box(g, M.black, 5.4, 3.7, 1.7, 0, -0.05, 1, 0.05);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { box(g, cols[(i * 2 + j * 3) % 5], 0.7, 0.3, 0.1, -2.1 + i * 1.05, -1.6 + j * 0.7, 1.86, 0.02); box(g, clear, 0.96, 0.6, 0.12, -2.1 + i * 1.05, -1.5 + j * 0.7, 1.94, 0.03); }
}
// PC : grille, façade vitrée, vitre latérale sur la carte mère, trois ventilateurs lumineux
function tower(g, { id, color }) {
  const y = 2.4; box(g, own(M.black, color, '#17181a'), 2.2, 4.6, 4.8, 0, y, 0, 0.06);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 40), glow([0x23c8ff, 0x9a4dff, 0xff4fa0][i], 2, true)); r.position.set(0, 1.2 + i * 1.25, 2.43); g.add(r); }
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 5.2)); hit.position.y = y; hit.visible = false; hit.userData.lamp = id; hit.userData.loose = true; g.add(hit); // cible de clic, jamais dessinée
  plate(g, 2, 4.4, 0, y, 2.412, (c, w, h) => { c.fillStyle = '#07080a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2f34'; for (let j = 0, r = 0; j < h; j += 9, r++) for (let i = (r % 2) * 6; i < w; i += 12) { c.beginPath(); c.arc(i, j, 3, 0, 7); c.fill(); } }, 200);
  box(g, glass(0x0d1218, 0.3), 2.1, 4.5, 0.03, 0, y, 2.53, 0.01);
  const s = plate(g, 4.7, 4.5, -1.105, y, 0, (c, w, h) => { c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); c.fillStyle = '#16301f'; c.fillRect(w * 0.04, h * 0.04, w * 0.7, h * 0.92); c.fillStyle = '#233b2a'; for (let i = 0; i < 40; i++) c.fillRect(w * (0.06 + 0.64 * ((i * 7) % 13) / 13), h * (0.06 + 0.88 * ((i * 5) % 11) / 11), w * 0.03, h * 0.015); c.fillStyle = '#1b1d21'; c.fillRect(w * 0.1, h * 0.55, w * 0.6, h * 0.12); for (const k of [0.25, 0.5]) { c.fillStyle = '#0a0b0d'; c.beginPath(); c.arc(w * (0.1 + k * 0.6), h * 0.61, h * 0.045, 0, 7); c.fill(); c.strokeStyle = '#23c8ff'; c.lineWidth = 3; c.stroke(); } for (let i = 0; i < 4; i++) { c.fillStyle = '#d4d6d8'; c.fillRect(w * (0.45 + i * 0.045), h * 0.12, w * 0.025, h * 0.28); c.fillStyle = ['#23c8ff', '#9a4dff'][i % 2]; c.fillRect(w * (0.45 + i * 0.045), h * 0.12, w * 0.025, h * 0.02); } c.fillStyle = '#26282c'; c.fillRect(w * 0.78, h * 0.04, w * 0.18, h * 0.92); }, 150);
  s.rotation.y = -Math.PI / 2;
  box(g, glass(0x0d1218, 0.3), 0.03, 4.5, 4.7, -1.13, y, 0, 0.01);
  for (const dx of [-0.8, 0.8]) box(g, M.rubber, 0.35, 0.1, 4.2, dx, 0.05, 0, 0.03); // pieds
  const cables = new THREE.Group(); cables.visible = false; cables.userData.loose = true; g.add(cables); // jusqu'à la goulotte du Bureau maker, à sa place d'origine seulement
  for (const [dx, c] of [[-0.5, M.rubber], [0, M.rubber], [0.5, M.alu]]) cable(cables, [[dx, 6.62, -2.3], [dx * 1.1, 5.9, -2.2], [dx * 0.8, 5.2, -1.6], [dx * 0.6, 4.72, -1]], 0.03, c);
  return { lamp: true, cables };
}
function vise(g, { color }) {
  const m = phys({ color, roughness: 0.45, metalness: 0.3 });
  rod(g, m, 0.55, 0.2, 'y', 0, 0.1, 0, 32); box(g, m, 0.7, 0.8, 0.9, 0, 0.55, 0, 0.1); for (const k of [-0.1, 0.75]) { box(g, m, 1.25, 0.6, 0.35, 0, 1.15, k, 0.06); box(g, M.steel, 1.25, 0.22, 0.07, 0, 1.36, k + (k < 0 ? 0.2 : -0.2), 0.01); } rod(g, M.steel, 0.1, 1.5, 'z', 0, 0.75, 0.9, 16); rod(g, M.steel, 0.045, 1.2, 'x', 0, 0.75, 1.6, 12);
}
function toolbox(g, { color }) {
  box(g, phys({ color, roughness: 0.35, clearcoat: 0.5 }), 4.6, 1.9, 2.3, 0, 0.95, 0, 0.12); box(g, M.steel, 0.5, 0.35, 0.1, 0, 1.45, 1.18, 0.03); rod(g, M.black, 0.09, 1.8, 'x', 0, 2.25, 0, 12); for (const x of [-0.8, 0.8]) box(g, M.black, 0.14, 0.4, 0.2, x, 2.05, 0, 0.02);
  box(g, M.inner, 4.62, 0.05, 0.03, 0, 1.3, 1.16, 0.01); for (const dx of [-1.7, 1.7]) { box(g, M.steel, 0.4, 0.5, 0.1, dx, 1.35, 1.19, 0.03); box(g, M.steel, 0.5, 0.5, 0.06, dx * 0.88, 1.45, -1.17, 0.02); box(g, M.black, 0.16, 1.7, 0.16, dx * 1.32, 0.95, 1.08, 0.03); } // joint de couvercle, fermoirs, charnières, protège-coins
}
// pot de peinture : étiquette, coulures sur le bord, couvercle taché, anse
const TINS = { '#d8d6cf': tl('BLANC'), '#2e6b8a': tl('BLEU'), '#c8871d': tl('OCRE') };
function tin(g, { color }) {
  const rnd = dice(11), name = TINS[color], lab = T.label(512, 256, (c, w, h) => {
    c.fillStyle = '#b9bec3'; c.fillRect(0, 0, w, h); c.fillStyle = '#f1eee4'; c.fillRect(0, h * 0.36, w, h * 0.5); c.fillStyle = color; c.fillRect(0, h * 0.36, w, h * 0.1);
    c.fillStyle = '#23262a'; c.textAlign = 'center'; c.font = `700 ${h * 0.12}px ${FONT}`; c.fillText(tl('PEINTURE'), w / 2, h * 0.62); c.font = `600 ${h * 0.07}px ${FONT}`; c.fillText(`${name ? name + ' · ' : ''}${tl('MAT')} · ${num(2.5, 1)} L`, w / 2, h * 0.76);
    c.fillStyle = color; for (let i = 0; i < 7; i++) { const dx = w * (0.28 + rnd() * 0.44), l = h * (0.12 + rnd() * 0.3), r = 6 + rnd() * 5; c.fillRect(dx - r, 0, 2 * r, l); c.beginPath(); c.arc(dx, l, r, 0, 7); c.fill(); }
  }), m = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 48), phys({ map: lab, roughness: 0.55, metalness: 0.15 })));
  m.userData.tex = lab; m.rotation.y = Math.PI; m.position.y = 0.75; g.add(m); rod(g, ZINC, 0.74, 0.08, 'y', 0, 1.52, 0, 40); rod(g, M.alu, 0.64, 0.04, 'y', 0, 1.55, 0, 40);
  rod(g, plastic(color), 0.28, 0.012, 'y', 0.15, 1.575, -0.1, 24).scale.z = 0.6;
  const b = reg(new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 6, 28, Math.PI), M.steel)); b.rotation.x = Math.PI / 2; b.position.y = 1.59; g.add(b);
}
function tyres(g) {
  for (const [x, z, r] of [[-0.85, -0.6, -0.16], [0.85, 0.675, -0.24]]) { const t = new THREE.Group(); t.position.set(x, 3.1, z); t.rotation.x = r; g.add(t); const tyre = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.8, 24, 80), M.rubber); tyre.castShadow = tyre.receiveShadow = true; t.add(tyre); rod(t, M.alu, 1.62, 0.7, 'z', 0, 0, 0, 48); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; rod(t, M.black, 0.42, 0.72, 'z', Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0.01, 24); } }
}
function clock(g, { color }) {
  rod(g, own(M.white, color, '#e9e9e6'), 0.55, 0.3, 'z', 0, 0, 0.15, 40);
  plate(g, 1, 1, 0, 0, 0.31, (c, w) => { c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fillStyle = '#f4f2ea'; c.fill(); c.strokeStyle = '#17181a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.lineWidth = w * 0.025; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4); c.lineTo(w / 2 + Math.cos(a) * w * 0.46, w / 2 + Math.sin(a) * w * 0.46); c.stroke(); } for (const [a, l, k] of [[-2.6, 0.24, 0.04], [-0.5, 0.36, 0.025]]) { c.lineWidth = w * k; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a) * w * l, w / 2 + Math.sin(a) * w * l); c.stroke(); } }, 300, { cut: true }).castShadow = false;
}

// Fenêtres du mur gauche, origine au centre, mur en z = 0 ; panes : trous du mur [x0, x1, y0, y1]. L'ancienne baie garde son dessin.
const HIT = new THREE.MeshBasicMaterial();
const sill = (g, m, w, y) => box(g, m, w, 0.14, 1.2, 0, y, 0.1, 0.04);
const target = (g, w, h) => { const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), HIT); t.visible = false; g.add(t); }; // le vide se saisit aussi ; jamais dessiné
function bigWindow(g, o) {
  const m = plastic(o.color); for (const x of [-8, 0, 8]) for (const [w, h, u, y] of [[0.3, 16.5, x - 3.65, 0.1], [0.3, 16.5, x + 3.65, 0.1], [7.6, 0.3, x, -8], [7.6, 0.3, x, 8.2], [7.6, 0.22, x, 2.55]]) box(g, m, w, h, 0.35, u, y, -0.35, 0.04);
  sill(g, m, 24.4, -8.23); target(g, 23.6, 16.5); return {};
}
const frenchWindow = (W, H, n) => (g, o) => { // PVC à la française : dormant, un ou deux ouvrants, poignée, tablette
  const m = plastic(o.color), pane = glass(0xdfeaf0, 0.1), ring = (w, h, t, d, x, z) => { for (const s of [-1, 1]) { box(g, m, t, h, d, x + s * (w - t) / 2, 0, z, 0.03); box(g, m, w - 2 * t + 0.04, t, d, x, s * (h - t) / 2, z, 0.03); } };
  ring(W, H, 0.45, 0.6, 0, -0.35); const w = (W - 0.6) / n, h = H - 0.6;
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; ring(w, h, 0.62, 0.55, x, -0.2); const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.2, h - 1.2), pane); p.position.set(x, 0, -0.25); reg(p, false); g.add(p); for (const y of [-h / 2 + 1, h / 2 - 1]) rod(g, m, 0.07, 0.5, 'y', (n === 1 || !i ? -1 : 1) * (W / 2 - 0.3), y, 0.1, 14); }
  if (n > 1) box(g, m, 0.5, h, 0.12, 0, 0, 0.13, 0.04); const k = n > 1 ? 0 : W / 2 - 0.61, z = n > 1 ? 0.2 : 0.09; box(g, m, 0.3, 0.7, 0.1, k, 0, z, 0.04); rod(g, m, 0.09, 0.4, 'z', k, 0.1, z + 0.2, 16); box(g, m, 0.2, 1.25, 0.14, k, -0.42, z + 0.42, 0.06);
  sill(g, m, W + 0.6, -H / 2 - 0.07); return {};
};
const pane = (W, H, y, n) => ({ window: true, wall: true, high: true, build: frenchWindow(W, H, n), size: () => [W + 0.6, H + 0.4], panes: [[-W / 2, W / 2, -H / 2, H / 2]], y, c: ['#f1f1ee'], names: [tl('Couleur')] });

const C1 = [tl('Couleur')], C2 = [tl('Coque'), tl('Façade')], wall = { wall: true, high: true };
export const DECORS = Object.fromEntries(Object.entries({
  carton: { name: tl('Carton'), build: carton, rect: [-1.55, 1.55, -1.7, 1.7], h: 1.52, free: true, top: true, grow: [0.4, 2.5], c: ['#d8c8b4'], names: C1 },
  plante: { name: tl('Plante'), build: plant, rect: [-1.15, 1.15, -1.15, 1.15], h: 6, free: true, grow: [0.3, 2], c: ['#d9d4ca'], names: C1 },
  tapistisse: { name: tl('Tapis tissé'), build: rug, rect: [-11.8, 11.8, -6.5, 6.5], h: 0.13, free: true, floor: true, flat: true, grow: [0.3, 1.4], c: ['#ffffff'], names: C1 },
  antifatigue: { name: tl('Tapis antifatigue'), build: standMat, rect: [-8.75, 8.75, -3.25, 3.25], h: 0.1, free: true, floor: true, flat: true, grow: [0.3, 1.4], c: ['#17191b'], names: C1 },
  caisson: { name: tl('Caisson à tiroirs'), build: drawers(3, 5.6, [M.white, '#e9e9e6'], [M.white, '#e9e9e6']), rect: [-2, 2, -2.5, 2.65], h: 5.95, free: true, floor: true, c: ['#e9e9e6', '#e9e9e6'], names: C2 },
  servante: { name: tl('Servante d’atelier'), build: drawers(5, 5.9, [M.black, '#17181a'], [plastic(ORA), '#d8601a']), rect: [-2, 2, -2.5, 2.65], h: 6.25, free: true, floor: true, c: ['#17181a', '#d8601a'], names: C2 },
  corbeille: { name: tl('Corbeille'), build: bin, rect: [-0.67, 0.67, -0.67, 0.67], h: 1.65, free: true, grow: [0.6, 2], c: ['#202327'], names: C1 },
  etagere: { name: tl('Étagère avec livres'), build: shelf, ...wall, size: () => [7, 4.4], c: [], names: [] },
  casier: { name: tl('Casier à petites pièces'), build: bins, ...wall, size: () => [7, 4.4], c: [], names: [] },
  tour: { name: tl('PC fixe'), build: tower, rect: [-1.15, 1.15, -2.45, 2.55], h: 4.75, free: true, c: ['#17181a'], names: C1 },
  etau: { name: tl('Étau'), build: vise, rect: [-0.7, 0.7, -0.6, 0.5], h: 1.5, c: ['#23466b'], names: C1 }, // sa vis peut dépasser du plateau
  boiteoutils: { name: tl('Boîte à outils'), build: toolbox, rect: [-2.35, 2.35, -1.2, 1.25], h: 2.35, free: true, c: ['#a81e18'], names: C1 },
  peinture: { name: tl('Pot de peinture'), build: tin, rect: [-0.76, 0.76, -0.76, 0.76], h: 1.62, free: true, c: ['#2e6b8a'], names: C1 },
  pneus: { name: tl('Pneus'), build: tyres, rect: [-4, 4, -1.9, 2.2], h: 6.3, free: true, floor: true, c: [], names: [] },
  // Fenêtres courantes en France, haut à 2,15 m du sol comme les portes : deux vantaux 120 × 125 cm (allège 90 cm), un vantail 80 × 105 cm (allège 110 cm)
  fenetre1: { name: tl('Fenêtre simple'), ...pane(8, 10.5, 16.25, 1) },
  fenetre2: { name: tl('Fenêtre double'), ...pane(12, 12.5, 15.25, 2) },
  baie: { name: tl('Grande baie vitrée'), window: true, wall: true, high: true, build: bigWindow, size: () => [24.2, 17.3], panes: [-8, 0, 8].map(x => [x - 3.8, x + 3.8, -8.15, 8.35]), y: 16.65, c: ['#e9e9e6'], names: C1 },
  horloge: { name: tl('Horloge'), build: clock, ...wall, size: o => [1.4 * (o.k || 1), 1.4 * (o.k || 1)], grow: [0.6, 4], c: ['#e9e9e6'], names: C1 },
}).map(([k, t]) => [k, { turn: 0, ...t, decor: true }]));

// Décor de départ de chaque univers ; dx : suit le bout de l'atelier, comme le décor de droite d'avant
export const FIRST_DECOR = {
  classique: [{ type: 'caisson', on: 'sol', x: -6.2, z: -0.6 }, { type: 'tapistisse', on: 'sol', x: 1, z: 10.5 }, { type: 'corbeille', on: 'sol', x: 7, z: -1.4 }, { type: 'etagere', on: 'mur', dx: 21.4, y: 13 }, { type: 'plante', on: 'sol', dx: 19.2, z: 0.6, k: 1.35 }],
  maker: [{ type: 'servante', on: 'sol', x: -6.2, z: -0.6 }, { type: 'tour', on: 'sol', x: 6.9, z: -0.6 }, { type: 'antifatigue', on: 'sol', x: 0, z: 7.4 }, { type: 'casier', on: 'mur', dx: 21.2, y: 13 }],
  garage: [{ type: 'etau', on: 'principal', x: -8.3, z: 2.5 }, { type: 'boiteoutils', on: 'sol', x: -5.6, z: 0.8 }, { type: 'peinture', on: 'sol', x: 2.2, z: 0.6, color: '#d8d6cf' }, { type: 'peinture', on: 'sol', x: 3.8, z: 0.6 }, { type: 'peinture', on: 'sol', x: 5.4, z: 0.6, color: '#c8871d' }, { type: 'pneus', on: 'sol', dx: 20.45, z: -2 }, { type: 'horloge', on: 'mur', x: -11.8, y: 13.2 }],
};
