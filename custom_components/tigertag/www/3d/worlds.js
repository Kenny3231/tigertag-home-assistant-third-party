// Univers de l'atelier : murs, sol et plan de travail ; le décor à poser est dans decors.js. board reçoit le panneau d'outils, qui se déplace à part ; led : place du bandeau sous un plateau (sous le dessus, vers l'avant). desk() dessine un plan de travail de largeur w ; side reçoit ce qui reste fixe à droite, décalé quand on ajoute des meubles. 1 unité = 100 mm.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, phys, rep, box, rod, extr, plate, text, reg, side as prof } from './parts.js';
import { tl } from './i18n.js';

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
  box(p, edge, w, 0.34, 0.05, 0, D - 0.18, 3.15, 0.02); box(p, rail, w - 1.4, 0.2, 0.3, 0, D - 0.47, 2.5, 0.04); // assez haute pour le chariot à deux étages (69 cm avec son dessus)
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
// sign : style du panneau TigerSquad (squad.js), accroché en SIGN_AT
export const SIGN_AT = [14.4, 15.1, -4];
export const WORLDS = {
  classique: {
    name: tl('Bureau classique'), sign: 'affiche',
    wall: () => paint(0x74827e), floor: () => phys({ map: rep(T.floorMap, 8, 3.4), roughness: 1, roughnessMap: rep(T.woodRough, 6, 3), clearcoat: 0.1, clearcoatRoughness: 0.5 }),
    desk(g, D, w) { box(g, M.oak, w, 0.36, 7.15, 0, D - 0.18, -0.45, 0.05); legs(g, D, M.powder, w); deskFit(g, D, w, EDGE, M.powder, M.rubber); },
    build(g) {
      skirting(g, M.white);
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
      { // porte sectionnelle
        const w = 25, m = phys({ color: 0xd6d8d6, roughness: 0.55 }); for (let i = 0; i < 5; i++) { box(side, m, w, 4.1, 0.3, 32, 2.1 + i * 4.2, -3.8, 0.08); for (let k = 1; k < 4; k++) box(side, m, w, 0.08, 0.36, 32, i * 4.2 + k * 1.05, -3.8, 0.03); } box(side, M.powder, 0.5, 21.4, 0.5, 19.2, 10.7, -3.7, 0.04);
      }
    },
  },
};
