// Univers de l'atelier : murs, sol, plan de travail et décor. board reçoit le panneau d'outils, qui se déplace à part ; led : place du bandeau sous un plateau (sous le dessus, vers l'avant). desk() dessine un plan de travail de largeur w ; side reçoit le décor de droite, décalé quand on ajoute des meubles. 1 unité = 100 mm.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, FONT, phys, rep, box, rod, extr, rr, glow, plate, text, glass, reg, side as prof, cable } from './parts.js';
import { tl, num } from './i18n.js';

const V = (x, y) => new THREE.Vector2(x, y), poly = (...p) => new THREE.Shape(p.map(q => V(...q)));
const paint = (color, o = {}) => phys({ color, roughness: 0.95, normalMap: T.plasterNormal, normalScale: V(0.35, 0.35), ...o });
const plastic = c => phys({ color: c, roughness: 0.45 });

const EDGE = phys({ color: 0x8a6a46, roughness: 0.55, clearcoat: 0.2 }), INK = phys({ color: 0x202327, roughness: 0.5, normalMap: rep(T.grainNormal, 8, 3) }), BEAM = phys({ map: rep(T.worn(), 0.6, 0.25), color: 0xdcc09c, roughness: 0.9 }), ZINC = phys({ color: 0x8e949a, metalness: 0.85, roughness: 0.42 });
// ── Outils accrochés : origine au crochet, l'outil pend vers le bas ──────────
const RED = plastic(0xb3261e), YEL = plastic(0xd99a12), BLU = plastic(0x1f5fa8), ORA = plastic(0xd8601a), WOOD = phys({ color: 0xb98a55, roughness: 0.7 });
const hung = (p, x, y, z, draw) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); rod(g, M.steel, 0.03, 0.3, 'z', 0, 0, 0.12, 10); draw(g); return g; };
const TOOLS = {
  driver: (g, c, n = 1) => { rod(g, c, 0.13, 0.9, 'y', 0, -0.35, 0.2, 8); rod(g, M.steel, 0.035, 1.1 * n, 'y', 0, -0.8 - 0.55 * n, 0.2, 12); },
  spanner: (g, s) => { const w = 0.11 * s, q = new THREE.Shape(); q.absarc(0, 0, 0.24 * s, -1.1, Math.PI + 1.1, false); q.lineTo(-w, -1.9 * s); q.absarc(0, -2.1 * s, 0.26 * s, 2.2, Math.PI * 1.36, false); q.lineTo(-0.08 * s, -2.12 * s); q.lineTo(0.08 * s, -2.12 * s); q.absarc(0, -2.1 * s, 0.26 * s, -0.36 * Math.PI, 0.94, false); q.lineTo(w, -0.21 * s); const h = new THREE.Path(); h.absarc(0, 0, 0.13 * s, 0, 7, true); q.holes.push(h); extr(g, M.steel, q, 0.05, 0, 0, 0.08, 0.01); },
  pliers: (g, c) => { for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.05, -0.75], [0.2, -1.05], [0.24, -1.5], [0.17, -1.95]].map(([x, y]) => new THREE.Vector3(x * s, y, 0.14))), 24, 0.075, 10), c); h.castShadow = true; g.add(h); } extr(g, M.steel, poly([-0.17, -0.8], [0.17, -0.8], [0.19, -0.45], [0.05, 0.1], [-0.05, 0.1], [-0.19, -0.45]), 0.1, 0, 0, 0.09, 0.015); rod(g, M.alu, 0.07, 0.16, 'z', 0, -0.6, 0.15, 20); },
  hammer: g => { rod(g, WOOD, 0.1, 2.5, 'y', 0, -1.2, 0.22, 14); box(g, M.black, 0.75, 0.3, 0.3, -0.1, 0, 0.22, 0.04); rod(g, M.steel, 0.17, 0.2, 'x', 0.36, 0, 0.22, 20); },
  saw: g => { extr(g, M.steel, poly([0, 0.1], [3.4, -0.25], [3.4, -0.55], [0, -1.05]), 0.02, 0, 0, 0.1, 0); const q = poly([0.1, 0.2], [0.1, -1.15], [-0.75, -1.25], [-0.95, -0.1], [-0.5, 0.25]), h = new THREE.Path([V(-0.1, -0.15), V(-0.15, -0.85), V(-0.55, -0.9), V(-0.65, -0.2)]); q.holes.push(h); extr(g, WOOD, q, 0.14, 0, 0, 0.05, 0.03); },
  caliper: g => { extr(g, M.steel, poly([-0.09, 0.1], [0.09, 0.1], [0.09, -2.2], [-0.09, -2.2]), 0.03, 0, 0, 0.1, 0.005); extr(g, M.steel, poly([0.08, 0.05], [0.65, -0.12], [0.08, -0.25]), 0.03, 0, 0, 0.1, 0.005); extr(g, M.steel, poly([0.08, -0.32], [0.65, -0.42], [0.08, -0.62]), 0.03, 0, 0, 0.1, 0.005); box(g, M.black, 0.5, 0.75, 0.12, 0, -0.72, 0.17, 0.03); plate(g, 0.36, 0.22, 0, -0.6, 0.235, text('12.70', 36, '#1b201b', '#b9c2b4'), 300); },
  square: g => { extr(g, M.steel, poly([-0.12, 0.1], [0.12, 0.1], [0.12, -1.9], [-0.12, -1.9]), 0.03, 0, 0, 0.1, 0); box(g, WOOD, 1.2, 0.24, 0.16, 0.45, 0, 0.14, 0.02); },
};
// panneau perforé au pas de 25 mm
function pegboard(p, w, h, x, y, color, hole) {
  const t = T.label(128, 128, c => { c.fillStyle = color; c.fillRect(0, 0, 128, 128); c.fillStyle = hole; c.beginPath(); c.arc(64, 64, 17, 0, 7); c.fill(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w * 4, h * 4);
  box(p, plastic(color), w + 0.1, h + 0.1, 0.1, x, y, -3.93, 0.03); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), phys({ map: t, roughness: 0.6 })); m.position.set(x, y, -3.87); m.receiveShadow = true; p.add(m);
}
function skirting(p, mat) { box(p, mat, 131, 0.9, 0.16, 51.5, 0.45, -3.92, 0.04); box(p, mat, 0.16, 0.9, 60, -13.92, 0.45, 26, 0.04); box(p, mat, 131, 0.16, 0.2, 51.5, 0.98, -3.9, 0.05); box(p, mat, 0.2, 0.16, 60, -13.9, 0.98, 26, 0.05); } // + moulure de couronnement
function legs(p, D, mat, w) {
  const e = w / 2 - 0.6;
  for (const x of [-e, e]) { for (const z of [-3.3, 2.5]) box(p, mat, 0.5, D - 0.36, 0.5, x, (D - 0.36) / 2, z, 0.04); box(p, mat, 0.5, 0.5, 6.2, x, D - 0.62, -0.4, 0.04); box(p, mat, 0.4, 0.4, 5.4, x, 1.2, -0.4, 0.04); }
  box(p, mat, w - 1.4, 0.5, 0.3, 0, D - 0.62, -3.3, 0.04);
}
let BRK_; // équerre de pied avec ses 4 vis
const BRK = () => BRK_ ??= phys({ map: T.label(128, 128, c => { c.fillStyle = '#9ba1a7'; c.fillRect(0, 0, 128, 128); for (const [x, y] of [[26, 26], [102, 26], [26, 102], [102, 102]]) { c.fillStyle = '#4d5258'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.fillStyle = '#c9ced3'; c.beginPath(); c.arc(x, y, 8.5, 0, 7); c.fill(); c.fillStyle = '#4d5258'; c.fillRect(x - 7, y - 1.5, 14, 3); } }), metalness: 0.6, roughness: 0.4 });
// patins, équerres vissées, chant avant et traverse avant : commun aux bureaux
function deskFit(p, D, w, edge, rail, pad) {
  const e = w / 2 - 0.6;
  for (const x of [-e, e]) { for (const z of [-3.3, 2.5]) box(p, pad, 0.7, 0.1, 0.7, x, 0.05, z, 0.03); box(p, BRK(), 0.5, 0.5, 0.04, x, D - 0.75, 2.77, 0.01); }
  box(p, edge, w, 0.34, 0.05, 0, D - 0.18, 3.15, 0.02); box(p, rail, w - 1.4, 0.4, 0.3, 0, D - 0.62, 2.5, 0.04);
}
function drawers(p, mat, front, n, x, z, w, h, d) {
  box(p, mat, w, h, d, x, h / 2 + 0.3, z, 0.05); const k = h / n, fz = z + d / 2;
  box(p, M.inner, w - 0.08, h - 0.1, 0.04, x, h / 2 + 0.3, fz, 0.01); // fond sombre : les jeux entre tiroirs se voient
  for (let i = 0; i < n; i++) { const y = 0.3 + k * (i + 0.5); box(p, front, w - 0.2, k - 0.12, 0.12, x, y, fz + 0.04, 0.04); box(p, M.inner, w * 0.5, 0.2, 0.04, x, y + k * 0.28, fz + 0.1, 0.01); box(p, M.alu, w * 0.5, 0.035, 0.08, x, y + k * 0.28 - 0.1, fz + 0.1, 0.01); } // poignée creusée
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) rod(p, M.rubber, 0.14, 0.1, 'x', x + dx * (w / 2 - 0.5), 0.15, z + dz * (d / 2 - 0.6), 16); // roulettes
  rod(p, M.steel, 0.07, 0.04, 'z', x + w / 2 - 0.5, 0.3 + k * (n - 0.5) - 0.05, fz + 0.11, 14); // serrure
}
// corbeille ajourée : paroi perforée, jonc, fond
function bin(p, x, z) {
  const holes = T.label(32, 32, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#000'; for (const [a, b] of [[8, 8], [24, 24]]) { c.beginPath(); c.arc(a, b, 5.5, 0, 7); c.fill(); } }, false); holes.wrapS = holes.wrapT = THREE.RepeatWrapping;
  const m = phys({ color: 0x202327, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide, alphaMap: rep(holes, 28, 12), alphaTest: 0.5 }), g = new THREE.Group(); g.position.set(x, 0, z); p.add(g);
  g.add(reg(new THREE.Mesh(new THREE.LatheGeometry([V(0.5, 0.1), V(0.62, 1.6)], 48), m))); rod(g, M.black, 0.5, 0.06, 'y', 0, 0.09, 0, 40);
  const r = reg(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 48), M.black)); r.rotation.x = Math.PI / 2; r.position.y = 1.6; g.add(r);
}
// tapis tissé : corps, face tissée, franges
function rug(p, x, z, w, d) {
  box(p, phys({ color: 0x363f49, roughness: 1 }), w, 0.12, d, x, 0.06, z, 0.05);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, d - 0.16), phys({ map: T.rugMap(), roughness: 1, normalMap: rep(T.weaveNormal(), w, d), normalScale: V(0.9, 0.9), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  top.rotation.x = -Math.PI / 2; top.position.set(x, 0.122, z); top.receiveShadow = true; p.add(top);
  const fm = phys({ map: T.fringeMap(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, d - 0.3), fm); f.rotation.x = -Math.PI / 2; f.scale.x = s; f.position.set(x + s * (w / 2 + 0.4), 0.05, z); f.receiveShadow = true; p.add(f); }
}
// PC : grille, façade vitrée, vitre latérale sur la carte mère
function pc(p, x, y, z) {
  plate(p, 2, 4.4, x, y, z + 2.412, (c, w, h) => { c.fillStyle = '#07080a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2f34'; for (let j = 0, r = 0; j < h; j += 9, r++) for (let i = (r % 2) * 6; i < w; i += 12) { c.beginPath(); c.arc(i, j, 3, 0, 7); c.fill(); } }, 200);
  box(p, glass(0x0d1218, 0.3), 2.1, 4.5, 0.03, x, y, z + 2.53, 0.01);
  const s = plate(p, 4.7, 4.5, x - 1.105, y, z, (c, w, h) => { c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); c.fillStyle = '#16301f'; c.fillRect(w * 0.04, h * 0.04, w * 0.7, h * 0.92); c.fillStyle = '#233b2a'; for (let i = 0; i < 40; i++) c.fillRect(w * (0.06 + 0.64 * ((i * 7) % 13) / 13), h * (0.06 + 0.88 * ((i * 5) % 11) / 11), w * 0.03, h * 0.015); c.fillStyle = '#1b1d21'; c.fillRect(w * 0.1, h * 0.55, w * 0.6, h * 0.12); for (const k of [0.25, 0.5]) { c.fillStyle = '#0a0b0d'; c.beginPath(); c.arc(w * (0.1 + k * 0.6), h * 0.61, h * 0.045, 0, 7); c.fill(); c.strokeStyle = '#23c8ff'; c.lineWidth = 3; c.stroke(); } for (let i = 0; i < 4; i++) { c.fillStyle = '#d4d6d8'; c.fillRect(w * (0.45 + i * 0.045), h * 0.12, w * 0.025, h * 0.28); c.fillStyle = ['#23c8ff', '#9a4dff'][i % 2]; c.fillRect(w * (0.45 + i * 0.045), h * 0.12, w * 0.025, h * 0.02); } c.fillStyle = '#26282c'; c.fillRect(w * 0.78, h * 0.04, w * 0.18, h * 0.92); }, 150);
  s.rotation.y = -Math.PI / 2;
  box(p, glass(0x0d1218, 0.3), 0.03, 4.5, 4.7, x - 1.13, y, z, 0.01);
  for (const dx of [-0.8, 0.8]) box(p, M.rubber, 0.35, 0.1, 4.2, x + dx, 0.05, z, 0.03); // pieds
}
// pot de peinture : étiquette, coulures sur le bord, couvercle taché, anse
function pot(p, x, z, c, name) {
  const col = '#' + c.toString(16).padStart(6, '0'), lab = T.label(512, 256, (g, w, h) => {
    g.fillStyle = '#b9bec3'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1eee4'; g.fillRect(0, h * 0.36, w, h * 0.5); g.fillStyle = col; g.fillRect(0, h * 0.36, w, h * 0.1);
    g.fillStyle = '#23262a'; g.textAlign = 'center'; g.font = `700 ${h * 0.12}px ${FONT}`; g.fillText(tl('PEINTURE'), w / 2, h * 0.62); g.font = `600 ${h * 0.07}px ${FONT}`; g.fillText(`${name} · ${tl('MAT')} · ${num(2.5, 1)} L`, w / 2, h * 0.76);
    g.fillStyle = col; for (let i = 0; i < 7; i++) { const dx = w * (0.28 + T.rnd() * 0.44), l = h * (0.12 + T.rnd() * 0.3), r = 6 + T.rnd() * 5; g.fillRect(dx - r, 0, 2 * r, l); g.beginPath(); g.arc(dx, l, r, 0, 7); g.fill(); }
  }), m = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 48), phys({ map: lab, roughness: 0.55, metalness: 0.15 })));
  m.rotation.y = Math.PI; m.position.set(x, 2.5, z); p.add(m);
  rod(p, ZINC, 0.74, 0.08, 'y', x, 3.27, z, 40); rod(p, M.alu, 0.64, 0.04, 'y', x, 3.3, z, 40);
  const sm = rod(p, plastic(c), 0.28, 0.012, 'y', x + 0.15, 3.325, z - 0.1, 24); sm.scale.z = 0.6;
  const b = reg(new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 6, 28, Math.PI), M.steel)); b.rotation.x = Math.PI / 2; b.position.set(x, 3.34, z); p.add(b);
}
// bac à vis à bec : profil de côté extrudé + tas de vis
function bac(p, c, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  prof(g, c, [[-0.35, -0.3], [0.35, -0.3], [0.37, -0.02], [0.2, 0.1], [-0.35, 0.3]], 0.9, 0, 0.012);
  const h = new THREE.SphereGeometry(1, 20, 12), a = h.attributes.position; // tas de vis : ellipsoïde bosselé
  for (let i = 0; i < a.count; i++) { const [X, Y, Z] = [a.getX(i), a.getY(i), a.getZ(i)], k = 1 + 0.16 * Math.sin(X * 13 + Z * 7) * Math.sin(Z * 11 - Y * 5) + 0.08 * Math.sin(X * 29 + Y * 17); a.setXYZ(i, X * k * 0.37, Y * k * 0.13, Z * k * 0.27); } h.computeVertexNormals();
  const m = reg(new THREE.Mesh(h, BOLTS())); m.position.set(0, 0.19, -0.06); m.rotation.x = -0.35; g.add(m);
}
let BOLTS_; const BOLTS = () => BOLTS_ ??= phys({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.38, normalMap: rep(T.grainNormal, 3, 3), normalScale: V(1.2, 1.2) });
function plant(p, x, y, z, s) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 1.9, 48), phys({ color: 0xd9d4ca, roughness: 0.8 })); pot.position.y = 0.95; pot.castShadow = pot.receiveShadow = true; g.add(pot); rod(g, phys({ color: 0x2b1d14, roughness: 1 }), 1.05, 0.04, 'y', 0, 1.9, 0, 32);
  const leaf = new THREE.PlaneGeometry(1, 1, 6, 14), a = leaf.attributes.position; // feuille lancéolée qui retombe
  for (let i = 0; i < a.count; i++) { const v = a.getY(i) + 0.5, u = a.getX(i) * 2, w = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.05)) ** 0.8 * 0.34; a.setXYZ(i, u * w, v * 4.6 - v * v * 1.1, v * v * 2.1 + Math.abs(u) * w * 0.35); } leaf.computeVertexNormals();
  const mats = [0x2f5c33, 0x3c6e3a, 0x274d2d].map(c => phys({ color: c, roughness: 0.45, clearcoat: 0.25, side: THREE.DoubleSide }));
  for (let i = 0; i < 17; i++) { const m = new THREE.Mesh(leaf, mats[i % 3]); m.position.y = 1.8; m.rotation.set(-0.1 + T.rnd() * 0.45, i * 2.4, 0, 'YXZ'); m.scale.setScalar(0.72 + T.rnd() * 0.42); m.castShadow = m.receiveShadow = true; g.add(m); }
}
function books(p, x, y, z, n) { let u = x; const C = [0x7a2e24, 0xd8cfbb, 0x24465c, 0x3d5a40, 0xc08a3a, 0x2a2b2e, 0x8c8f93]; for (let i = 0; i < n; i++) { const w = 0.2 + T.rnd() * 0.22, h = 1.7 + T.rnd() * 0.7; box(p, plastic(C[Math.floor(T.rnd() * C.length)]), w, h, 1.5, u + w / 2, y + h / 2, z, 0.02); u += w + 0.01; } }

// sign : style du panneau TigerSquad (squad.js), accroché en SIGN_AT
export const SIGN_AT = [14.4, 15.1, -4];
export const WORLDS = {
  classique: {
    name: tl('Bureau classique'), sign: 'affiche',
    wall: () => paint(0x74827e), floor: () => phys({ map: rep(T.floorMap, 8, 3.4), roughness: 1, roughnessMap: rep(T.woodRough, 6, 3), clearcoat: 0.1, clearcoatRoughness: 0.5 }),
    desk(g, D, w) { box(g, M.oak, w, 0.36, 7.15, 0, D - 0.18, -0.45, 0.05); legs(g, D, M.powder, w); deskFit(g, D, w, EDGE, M.powder, M.rubber); },
    build(g, D, side) {
      skirting(g, M.white);
      drawers(g, M.white, M.white, 3, -6.2, -0.6, 4, 5.6, 5); 
      rug(g, 1, 10.5, 22, 13);
      box(side, M.oak, 6.4, 0.3, 2.2, 21.4, 11.2, -2.9, 0.04); books(side, 18.6, 11.35, -2.9, 11); plant(side, 23.2, 11.35, -2.8, 0.42);
      plant(side, 19.2, 0, 0.6, 1.35);
      bin(g, 7, -1.4);
    },
  },
  maker: {
    name: tl('Bureau maker'), sign: 'neon',
    wall: () => paint(0x3a424c), floor: () => phys({ color: 0x9da3a8, map: rep(T.concrete(), 10, 4.4), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    desk(g, D, w) { box(g, INK, w, 0.36, 7.15, 0, D - 0.18, -0.45, 0.05); legs(g, D, M.shell, w); deskFit(g, D, w, M.alu, INK, M.rubber); box(g, plastic(0x2a2d30), w - 2.7, 0.5, 0.9, 0, D - 0.61, -2.9, 0.04); }, // + goulotte sous le plateau
    build(g, D, side, board) {
      skirting(g, M.black);
      pegboard(board, 18, 6.8, 0, 11.7, '#c9ced1', '#4a5055');
      const z = -3.86; let x = -2.4; for (const [c, n] of [[ORA, 0.7], [ORA, 0.9], [BLU, 0.7], [BLU, 1]]) { hung(board, x, 14.4, z, q => TOOLS.driver(q, c, n)); x += 0.5; }
      hung(board, 0.4, 14.4, z, q => TOOLS.pliers(q, RED)); hung(board, 1.4, 14.4, z, q => TOOLS.pliers(q, BLU)); hung(board, 2.5, 14.5, z, TOOLS.caliper); hung(board, 6.4, 14.4, z, q => TOOLS.spanner(q, 0.8)); hung(board, 7.1, 14.4, z, q => TOOLS.spanner(q, 0.65)); hung(board, 8, 14.4, z, TOOLS.square);
      for (let i = 0; i < 4; i++) bac(board, [ORA, YEL, BLU, RED][i], 5.9 + i * 0.98, 10.9, -3.5); box(board, M.alu, 4.1, 0.05, 0.9, 7.37, 10.575, -3.45, 0.01); // bacs à vis à bec sur leur tablette
      drawers(g, M.black, ORA, 5, -6.2, -0.6, 4, 5.9, 5);
      box(g, M.black, 2.2, 4.6, 4.8, 6.9, 2.4, -0.6, 0.06); const tour = g.userData.pc = new THREE.Group(); g.add(tour); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 40), glow([0x23c8ff, 0x9a4dff, 0xff4fa0][i], 2, true)); r.position.set(6.9, 1.2 + i * 1.25, 1.83); tour.add(r); } const hit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 5.2)); hit.position.set(6.9, 2.4, -0.6); hit.visible = false; hit.userData.lamp = 'pc'; tour.add(hit); // PC à ventilateurs lumineux
      pc(g, 6.9, 2.4, -0.6);
      for (const [dx, c] of [[-0.5, M.rubber], [0, M.rubber], [0.5, M.alu]]) cable(g, [[6.9 + dx, 6.62, -2.9], [6.9 + dx * 1.1, 5.9, -2.8], [6.9 + dx * 0.8, 5.2, -2.2], [6.9 + dx * 0.6, 4.72, -1.6]], 0.03, c); // câbles goulotte → PC
      box(side, M.powder, 6.6, 0.16, 2.8, 21.2, 11, -2.6, 0.03); // étagère : casier à petites pièces
      box(side, M.black, 5.4, 3.7, 1.7, 21.2, 12.95, -3, 0.05); const bin = phys({ color: 0xa8c6d8, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false }); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { box(side, [ORA, BLU, YEL, RED, M.alu][(i * 2 + j * 3) % 5], 0.7, 0.3, 0.1, 19.1 + i * 1.05, 11.4 + j * 0.7, -2.14, 0.02); box(side, bin, 0.96, 0.6, 0.12, 19.1 + i * 1.05, 11.5 + j * 0.7, -2.06, 0.03); }
      const mat = phys({ color: 0x17191b, roughness: 0.85, normalMap: rep(T.bumpNormal(), 34, 12), normalScale: V(1.4, 1.4) }); box(g, mat, 17, 0.1, 6, 0, 0.05, 7.4, 0.045); box(g, phys({ color: 0x1d2023, roughness: 0.9 }), 17.5, 0.04, 6.5, 0, 0.02, 7.4, 0.02); // tapis antifatigue à picots
    },
  },
  garage: {
    name: tl('Garage avec établi'), sign: 'plaque',
    wall: () => { const [map, normalMap] = T.blocks(); return phys({ map, normalMap, normalScale: V(1.2, 1.2), roughness: 0.95 }); }, scale: [[13.1, 7.5], [0.1, 0.125]],
    floor: () => { const [map, bump] = T.slab(); return phys({ map: rep(map, 10, 4.4), bumpMap: rep(bump, 10, 4.4), bumpScale: 4, color: 0x8f8d88, roughness: 0.85 }); },
    desk(g, D, w) {
      const e = w / 2 - 0.8; box(g, BEAM, w, 0.7, 7.15, 0, D - 0.35, -0.45, 0.06); for (const x of w > 12 ? [-e, 0, e] : [-e, e]) for (const z of [-3.2, 2.3]) box(g, BEAM, 0.9, D - 0.7, 0.9, x, (D - 0.7) / 2, z, 0.05);
      box(g, BEAM, w - 0.8, 0.9, 0.35, 0, D - 1.15, 2.6, 0.04); box(g, BEAM, w - 1.4, 0.3, 5.6, 0, 1.6, -0.45, 0.04);
      for (const x of [-e, e]) for (const y of [D - 0.9, D - 1.4]) rod(g, ZINC, 0.11, 0.06, 'z', x, y, 2.8, 6); // boulons
      for (const x of [-w / 4, w / 4]) box(g, BEAM, 0.5, 0.35, 5.6, x, D - 0.875, -0.45, 0.03); // traverses sous le plateau
      box(g, ZINC, w - 1.4, 0.45, 0.05, 0, 1.58, 2.38, 0.01); box(g, ZINC, w - 1.4, 0.04, 0.4, 0, 1.77, 2.15, 0.01); // cornière de la tablette
    },
    led: [1.64, 2.88],
    build(g, D, side, board) {
      pegboard(board, 18, 6.8, 0, 11.7, '#4b5a52', '#1d2420');
      const z = -3.86; [1, 0.9, 0.78, 0.68, 0.58].forEach((s, i) => hung(board, -2.7 + i * 0.68, 14.4, z, q => TOOLS.spanner(q, s)));
      hung(board, 1.2, 14.4, z, TOOLS.hammer); hung(board, 2.4, 14.4, z, q => TOOLS.pliers(q, RED)); hung(board, 5.5, 14.5, z, TOOLS.saw); [RED, YEL, RED].forEach((c, i) => hung(board, 5.7 + i * 0.6, 12.6, z, q => TOOLS.driver(q, c, 0.8))); hung(board, 8, 12.8, z, TOOLS.square);
      { // étau
        const v = new THREE.Group(), blue = phys({ color: 0x23466b, roughness: 0.45, metalness: 0.3 }); v.position.set(-8.3, D, 2.5); g.add(v);
        rod(v, blue, 0.55, 0.2, 'y', 0, 0.1, 0, 32); box(v, blue, 0.7, 0.8, 0.9, 0, 0.55, 0, 0.1); for (const k of [-0.1, 0.75]) { box(v, blue, 1.25, 0.6, 0.35, 0, 1.15, k, 0.06); box(v, M.steel, 1.25, 0.22, 0.07, 0, 1.36, k + (k < 0 ? 0.2 : -0.2), 0.01); } rod(v, M.steel, 0.1, 1.5, 'z', 0, 0.75, 0.9, 16); rod(v, M.steel, 0.045, 1.2, 'x', 0, 0.75, 1.6, 12);
      }
      box(g, phys({ color: 0xa81e18, roughness: 0.35, clearcoat: 0.5 }), 4.6, 1.9, 2.3, -5.6, 2.7, 0.8, 0.12); box(g, M.steel, 0.5, 0.35, 0.1, -5.6, 3.2, 1.98, 0.03); rod(g, M.black, 0.09, 1.8, 'x', -5.6, 4, 0.8, 12); for (const x of [-6.4, -4.8]) box(g, M.black, 0.14, 0.4, 0.2, x, 3.8, 0.8, 0.02); // boîte à outils
      box(g, M.inner, 4.62, 0.05, 0.03, -5.6, 3.05, 1.96, 0.01); for (const dx of [-1.7, 1.7]) { box(g, M.steel, 0.4, 0.5, 0.1, -5.6 + dx, 3.1, 1.99, 0.03); box(g, M.steel, 0.5, 0.5, 0.06, -5.6 + dx * 0.88, 3.2, -0.37, 0.02); box(g, M.black, 0.16, 1.7, 0.16, -5.6 + dx * 1.32, 2.7, 1.88, 0.03); } // joint de couvercle, fermoirs, charnières, protège-coins
      [[2.2, 0xd8d6cf, tl('BLANC')], [3.8, 0x2e6b8a, tl('BLEU')], [5.4, 0xc8871d, tl('OCRE')]].forEach(([x, c, n]) => pot(g, x, 0.6, c, n)); // pots de peinture
      for (const [x, r] of [[19.6, -0.16], [21.3, -0.24]]) { const t = new THREE.Group(); t.position.set(x, 3.1, -2.6 + (x - 19.6) * 0.75); t.rotation.x = r; side.add(t); const tyre = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.8, 24, 80), M.rubber); tyre.castShadow = tyre.receiveShadow = true; t.add(tyre); rod(t, M.alu, 1.62, 0.7, 'z', 0, 0, 0, 48); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; rod(t, M.black, 0.42, 0.72, 'z', Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0.01, 24); } } // pneus
      { // porte sectionnelle
        const w = 25, m = phys({ color: 0xd6d8d6, roughness: 0.55 }); for (let i = 0; i < 5; i++) { box(side, m, w, 4.1, 0.3, 32, 2.1 + i * 4.2, -3.8, 0.08); for (let k = 1; k < 4; k++) box(side, m, w, 0.08, 0.36, 32, i * 4.2 + k * 1.05, -3.8, 0.03); } box(side, M.powder, 0.5, 21.4, 0.5, 19.2, 10.7, -3.7, 0.04);
      }
      rod(g, M.white, 0.55, 0.3, 'z', -11.8, 13.2, -3.85, 40); const face = plate(g, 1.0, 1.0, -11.8, 13.2, -3.69, (c, w) => { c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fillStyle = '#f4f2ea'; c.fill(); c.strokeStyle = '#17181a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.lineWidth = w * 0.025; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4); c.lineTo(w / 2 + Math.cos(a) * w * 0.46, w / 2 + Math.sin(a) * w * 0.46); c.stroke(); } for (const [a, l, k] of [[-2.6, 0.24, 0.04], [-0.5, 0.36, 0.025]]) { c.lineWidth = w * k; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a) * w * l, w / 2 + Math.sin(a) * w * l); c.stroke(); } }, 300, { cut: true }); face.castShadow = false; // horloge
    },
  },
};
