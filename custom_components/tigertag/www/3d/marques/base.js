// Formes communes aux imprimantes ajoutées, toutes marques. 1 unité = 100 mm, origine au centre de la base, comme demo-3d/printers.js.
import * as THREE from 'three';
import { M, phys, glass, glow, reg, box, rod, extr, rr, plate, cable } from '../parts.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), Y0 = 0.14; // Y0 : même garde au sol que la démo, le haut d'une machine est à Y0 + H
export const metal = (color, metalness = 0.6, roughness = 0.42) => phys({ color, metalness, roughness, normalMap: M.shell.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) });
export const paint = (color, roughness = 0.42) => phys({ color, roughness });
export const smoke = (o = 0.3) => glass(0x1a1d20, o);

// contour d'un rectangle à coins arrondis (n = 8) ou coupés (n = 1), en partant du haut à gauche et en descendant
export function turn(w, h, r, n = 8) {
  const out = [], c = [[-1, 1, 90], [-1, -1, 180], [1, -1, 270], [1, 1, 0]];
  for (const [sx, sy, a0] of c) for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; out.push(new THREE.Vector2(sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a))); }
  return out;
}
// assemble des faces, sépare les sommets et lisse les normales sous 40° : arrondis doux, arêtes coupées nettes
const CREASE = Math.cos(40 * Math.PI / 180);
function mesh(p, mat, tris) {
  const pos = new Float32Array(tris.length * 3), nor = new Float32Array(tris.length * 3), faces = [], near = new Map(), key = v => v.map(k => Math.round(k * 2000)).join();
  tris.forEach((v, i) => pos.set(v, i * 3));
  for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]].map(v => new THREE.Vector3(...v)), n = b.sub(a).cross(c.sub(a)); faces.push(n); for (let k = 0; k < 3; k++) { const q = key(tris[i + k]); near.has(q) ? near.get(q).push(n) : near.set(q, [n]); } }
  tris.forEach((v, i) => { const f = faces[Math.floor(i / 3)], u = f.clone().normalize(), n = new THREE.Vector3(); for (const q of near.get(key(v))) if (q.clone().normalize().dot(u) > CREASE) n.add(q); n.normalize(); nor.set([n.x, n.y, n.z], i * 3); });
  const g = new THREE.BufferGeometry(), uv = new Float32Array(tris.length * 2);
  for (let i = 0; i < tris.length; i++) { const [x, y, z] = tris[i], n = [Math.abs(nor[i * 3]), Math.abs(nor[i * 3 + 1])]; uv.set(n[0] > 0.7 ? [z, y] : n[1] > 0.7 ? [x, z] : [x, y], i * 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = reg(new THREE.Mesh(g, mat)); p.add(m); return m;
}
const loop = (pts, z) => pts.map(q => [q.x, q.y, z]);
function wall(out, a, b, flip) { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, q = [a[i], a[j], b[j], a[i], b[j], b[i]]; out.push(...(flip ? q.reverse() : q)); } }
function cap(out, pts, hole, z, flip) { const all = [...pts, ...(hole || [])]; for (const f of THREE.ShapeUtils.triangulateShape(pts, hole ? [hole] : [])) { const q = f.map(i => [all[i].x, all[i].y, z]); out.push(...(flip ? q.reverse() : q)); } }
const bevels = (b, n) => n > 1 ? Array.from({ length: 6 }, (_, i) => { const a = i / 5 * Math.PI / 2; return [b * (1 - Math.cos(a)), b * Math.sin(a)]; }) : [[0, 0], [b, b]]; // [retrait, avancée]
const away = (pts, x, y) => pts.map(q => new THREE.Vector2(q.x + x, q.y + y));
// cadre plat dont seul le bord extérieur est arrondi ou coupé, à l'avant : hole = [largeur, hauteur, rayon, x, y] ; z : face arrière
export function frame(p, mat, { w, h, r, n = 8, hole, depth, z, y, bevel = 0.05, back = false }) {
  const t = [], at = i => turn(w - 2 * i, h - 2 * i, Math.max(0.01, r - i), n), H = hole && away(turn(hole[0], hole[1], hole[2], 8), hole[3] || 0, hole[4] || 0);
  const steps = bevels(bevel, n).map(([i, k]) => loop(at(i), depth - bevel + k)); wall(t, loop(at(0), 0), steps[0]); for (let i = 1; i < steps.length; i++) wall(t, steps[i - 1], steps[i]);
  cap(t, at(bevel), H, depth); cap(t, at(0), H, 0, true); if (H) wall(t, loop(H, 0), loop(H, depth), true);
  const m = mesh(p, mat, t); m.position.set(0, y, z); if (back) { m.rotation.y = Math.PI; } return m;
}
// caisson : façade percée pour la porte, corps ouvert sur le dessus, dos plein. door = [largeur, hauteur, rayon, y du centre]
export function shell(p, { W, H, D, y0, r, n, bevel, door, mat, open = 0.34 }) {
  const y = y0 + H / 2, hd = D / 2, L = 0.3, th = 0.13, x = W / 2 - open, V2 = THREE.Vector2;
  frame(p, mat, { w: W, h: H, r, n, hole: [door[0], door[1], door[2], 0, door[3] - y], depth: L, z: hd - L, y, bevel });
  frame(p, mat, { w: W, h: H, r, n, depth: bevel + 0.02, z: -hd + bevel + 0.02, y, bevel, back: true });
  const c = [new V2(-x, H / 2), ...turn(W, H, r, n), new V2(x, H / 2), new V2(x, H / 2 - th), ...turn(W - 2 * th, H - 2 * th, Math.max(0.03, r - th), n).reverse(), new V2(-x, H / 2 - th)], t = [];
  wall(t, loop(c, 0), loop(c, D - L - bevel - 0.02)); mesh(p, mat, t).position.set(0, y, -hd + bevel + 0.02);
}
// porte vitrée : joint noir brillant et verre fumé
export function door(p, { w, h, r, y, z, rim = 0.12, foot = rim, tint = 0.3 }) {
  const s = rr(w, h, r), q = rr(w - 2 * rim, h - rim - foot, Math.max(0.03, r - rim * 0.5), THREE.Path), dy = (foot - rim) / 2;
  s.holes.push(new THREE.Path(q.getPoints(8).map(k => new THREE.Vector2(k.x, k.y + dy)))); extr(p, M.gloss, s, 0.03, 0, y, z, 0.006);
  box(p, smoke(tint), w - 2 * rim + 0.02, h - rim - foot + 0.02, 0.025, 0, y + dy, z + 0.012, 0);
}
// écran de la démo (480 × 272, dessiné par machine.js) dans son boîtier
export function screen(p, { x, y, z, tilt = 0, k = 1, mat = M.gloss, w = 1.36, h = 0.82, d = 0.1, turnY = 0 }) {
  const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.set(tilt, turnY, 0); p.add(s);
  box(s, mat, w * k, h * k, d, 0, 0, 0, 0.05); if (mat !== M.gloss) box(s, M.gloss, w * k - 0.05, h * k - 0.05, 0.02, 0, 0, d / 2, 0.01);
  const q = plate(s, 1.2, 0.68, 0, 0, d / 2 + 0.013, () => {}, 400, { glow: 1.25 }); Object.assign(q.material, { specularIntensity: 0, envMapIntensity: 0 }); // sinon le soleil délave les écrans penchés
  q.scale.setScalar(k * Math.min(w / 1.3, h / 0.76)); return q;
}
// tête : bout de buse toujours à y = -0,6 et z = +0,1, comme dans la démo. draw peint la façade ; fan = [y, rayon]
export function toolhead(p, { w, h, d = 0.5, y = 0, mat, draw, fan, r = 0.12, duct = M.black, extra }) {
  const g = new THREE.Group(), f = 0.1 + d / 2; p.add(g);
  box(g, mat, w, h, d, 0, y, 0.1, r); box(g, duct, w * 0.62, 0.2, d * 0.7, 0, y - h / 2 - 0.02, 0.1, 0.04);
  if (draw) plate(g, w * 0.8, h * 0.88, 0, y, f + 0.004, draw, 400, { cut: true });
  if (fan) { rod(g, M.alu, fan[1] + 0.03, 0.03, 'z', 0, fan[0], f + 0.004); rod(g, M.gloss, fan[1], 0.03, 'z', 0, fan[0], f + 0.012); }
  const nz = reg(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 24), M.copper)); nz.rotation.x = Math.PI; nz.position.set(0, -0.53, 0.1); g.add(nz);
  extra?.(g); g.userData.top = y + h / 2; return g;
}
// moyeu porte-bobine, axe X ; q : côté de la collerette
export const hub = (g, mat, q, x, y, z) => { rod(g, mat, 0.24, 0.8, 'x', x, y, z); rod(g, mat, 0.27, 0.06, 'x', x + q * 0.42, y, z); };
// mécanique CoreXY et intérieur : le plateau descend, le portique et la tête se déplacent. front : z des guides avant. top : haut du caisson, H : sa hauteur
export function coreXY(p, { W, D, H, y0, bed: b, head, drop = 0.8, wall = M.inner, back = wall, sheet = M.gold, label, rail = M.steel, shut = true, front = D / 2 - 0.6 }) {
  const hw = W / 2, hd = D / 2, top = y0 + H, iw = W - 0.26, gy = top - drop, rx = hw - 0.36;
  if (back) box(p, back, iw, H - 0.3, 0.05, 0, y0 + H / 2, -hd + 0.19, 0); box(p, M.inner, iw, 0.06, D - 0.5, 0, y0 + 0.36, -0.05, 0);
  if (shut) for (const q of [-1, 1]) box(p, wall, 0.03, H - 0.5, D - 0.55, q * (iw / 2 - 0.02), y0 + H / 2, -0.05, 0);
  for (const q of [-1, 1]) rod(p, rail, 0.045, D - 0.55, 'z', q * rx, gy, -0.03);
  for (const [x, z] of [[-1, front], [1, front], [0, -hd + 0.42]]) rod(p, M.steel, 0.05, H - 1.3, 'y', x * (hw - 0.42), y0 + H / 2 - 0.2, z);
  const bridge = new THREE.Group(), plateau = new THREE.Group(); bridge.position.y = gy; p.add(bridge, plateau);
  for (const z of [-0.13, 0.13]) rod(bridge, rail, 0.04, W - 0.74, 'x', 0, 0, z);
  for (const q of [-1, 1]) box(bridge, M.black, 0.26, 0.24, 0.5, q * (rx - 0.04), 0, 0, 0.04);
  const h = toolhead(bridge, head);
  box(plateau, sheet, b, 0.02, b, 0, -0.01, 0.08, 0); box(plateau, M.black, b + 0.06, 0.1, b + 0.06, 0, -0.075, 0.08, 0.03); box(plateau, M.black, W - 0.86, 0.22, 0.12, 0, -0.16, front - 0.02, 0.02);
  if (label) plate(plateau, W - 1.2, 0.17, 0, -0.16, hd - 0.557, label, 200);
  if (shut) box(p, glow(0xf4f8ff, 9), 0.03, 0.06, D * 0.5, -iw / 2 + 0.04, gy + 0.32, 0.1, 0);
  const pl = new THREE.PointLight(0xeef4ff, shut ? 14 : 6, W * 0.95, 1.7); pl.position.set(-0.9, gy + 0.05, hd - 0.7); p.add(pl);
  if (shut) cable(p, [[-1.2, 0.6, -hd + 0.02], [-1.2, 0.3, -hd - 0.3], [-0.9, 0.06, -hd - 0.38], [1.0, 0.05, -hd - 0.42]], 0.045);
  return {
    top, gy, bed: plateau, docks: [], seat: V(0, top + 0.03, -0.3), arch: top - 0.2,
    inlet: [V(1.35, top + 0.5, -hd - 0.27), V(1.75, top - 0.35, -hd - 0.42), V(1.3, top - 1.1, -hd - 0.24), V(1.1, top - 0.95, -hd + 0.3)],
    pose(x, z, k) { plateau.position.y = gy - 0.6 - k; h.position.x = x; bridge.position.z = z - 0.1; }, mouth: () => V(h.position.x, gy + h.userData.top, bridge.position.z + 0.1),
  };
}
// portique ouvert : le plateau avance et recule, la poutre monte. deck : hauteur du plateau ; end(arm, x, sens) dessine les bouts de la poutre
export function gantry(p, { W, D, H, deck, bed: b, head, beam, len, bedMat, ends, hose, sheet = M.gold, cordMat = M.rubber }) {
  const cz = -D * 0.17, arm = new THREE.Group(), plateau = new THREE.Group(); arm.position.z = cz + 0.32; plateau.position.y = deck; p.add(arm, plateau);
  if (beam) { box(arm, beam, len, 0.27, 0.2, 0, 0, 0, 0.03); box(arm, M.black, len - 0.4, 0.06, 0.05, 0, 0, 0.11, 0.01); } ends(arm, len / 2);
  const h = toolhead(arm, head); h.position.z = 0.2;
  box(plateau, sheet, b, 0.02, b, 0, -0.01, 0, 0); box(plateau, bedMat, b + 0.04, 0.2, b + 0.04, 0, -0.12, 0, 0.04); box(plateau, M.inner, b * 0.5, 0.1, b * 0.8, 0, -0.26, 0, 0.02);
  const cord = reg(new THREE.Mesh(new THREE.BufferGeometry(), cordMat)); p.add(cord);
  const mouth = () => V(h.position.x, arm.position.y + h.userData.top, arm.position.z + 0.3);
  return {
    top: H, bed: plateau, docks: [], seat: null, inlet: [V(-W * 0.62, H + 0.1, cz - 0.8), V(-W * 0.4, H + 0.9, cz - 0.2)], arch: H + 1.0, mouth,
    pose(x, z, k) {
      arm.position.y = deck + k + 0.6; h.position.x = x; plateau.position.z = cz + 0.62 - z;
      const pts = hose(mouth().add(V(0.1, -0.03, -0.1)), arm.position); cord.geometry.dispose(); cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 64, 0.045, 8);
    },
  };
}
