// Pièces posées sur le plateau : la vraie impression lue dans Home Assistant (lecteur.js), sinon un modèle au choix.
// Forme commune : count(couche) dit combien de triangles sont déjà imprimés, slice(couche) rend le bord coupé et les contours de la couche en cours.
import * as THREE from 'three';
import { GEAR } from './gear.js';
import { tl } from './i18n.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), P2 = pts => pts.map(p => new THREE.Vector2(...p)), LAYER = 0.002; // couches de 0,2 mm
const lathe = (pts, n = 72) => new THREE.LatheGeometry(P2(pts), n), move = (g, x, y, z) => g.translate(x, y, z), tube = (pts, r, n = 60, s = 18) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, s), ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => move(new THREE.SphereGeometry(r, r > 0.12 ? 40 : 20, r > 0.12 ? 26 : 13).scale(sx, sy, sz), x, y, z);
const solid = (shape, depth, bevel = 0.02) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 });
const ring = (n, fn) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) s[i ? 'lineTo' : 'moveTo'](...fn(i)); return s.closePath(); };
const fromGear = key => () => { const g = new THREE.Group(); GEAR[key].build(g, { color: '#ffffff', color2: '#ffffff' }); return g; };

function vase() { // coque ondulée, sans dessus
  const pos = [], uv = [], idx = [], R = 90, N = 180; for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) { const h = 1.7 * j / R, a = i / N * Math.PI * 2, r = (0.46 + 0.17 * Math.sin(h * 2.3 + 0.35)) * (1 + 0.055 * Math.cos(a * 9 + h * 3.4)); pos.push(Math.cos(a) * r, h, Math.sin(a) * r); uv.push(0, 0); }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return [g];
}
function rocket() {
  const fin = new THREE.Shape(P2([[0.2, 0.34], [0.5, 0.12], [0.5, 0], [0.4, 0], [0.2, 0.14]])), out = [lathe([[0, 0.12], [0.16, 0.12], [0.2, 0.2], [0.27, 0.5], [0.29, 0.75], [0.26, 1.02], [0.17, 1.3], [0.07, 1.48], [0, 1.54]]), lathe([[0, 0], [0.17, 0], [0.12, 0.13], [0, 0.13]])];
  for (let i = 0; i < 4; i++) out.push(move(solid(fin, 0.05, 0.012), 0, 0, -0.025).rotateY(i * Math.PI / 2 + 0.6)); out.push(new THREE.TorusGeometry(0.1, 0.03, 14, 40).translate(0, 0.86, 0.275)); return out;
}
const tree = () => [lathe([[0, 0], [0.12, 0], [0.12, 0.24], [0, 0.24]]), ...[[0.56, 0.2, 0.62], [0.45, 0.55, 0.56], [0.34, 0.88, 0.48], [0.22, 1.18, 0.36]].map(([r, y, h], k) => { // étages plissés
  const g = lathe([[0, 0], [r * 0.9, 0], [r, 0.03], [r * 0.55, h * 0.45], [0, h]], 144), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.09 * Math.cos(a * 12 + k); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return move(g, 0, y, 0);
}), move(solid(ring(10, i => { const r = i % 2 ? 0.055 : 0.13, a = i * Math.PI / 5 + Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.03, 0.01), 0, 1.6, -0.015)];
function cactus() {
  const ribs = (g, n) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.08 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * n); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
  const trunk = ribs(lathe([[0, 0], [0.19, 0], [0.22, 0.3], [0.22, 0.7], [0.18, 0.9], [0.1, 0.99], [0, 1.02]], 120), 10), arm = (s, y, h) => [tube([V(s * 0.12, y, 0), V(s * 0.3, y + 0.01, 0), V(s * 0.38, y + 0.1, 0), V(s * 0.39, y + h, 0)], 0.09), ball(0.09, s * 0.39, y + h, 0)];
  return [lathe([[0, 0], [0.28, 0], [0.34, 0.36], [0.4, 0.36], [0.4, 0.48], [0.33, 0.48], [0.33, 0.44], [0, 0.44]]), move(trunk, 0, 0.42, 0), ...arm(1, 0.82, 0.28), ...arm(-1, 0.98, 0.24), ...[0, 1, 2, 3, 4].map(i => ball(0.05, Math.cos(i * 1.257) * 0.055, 1.45, Math.sin(i * 1.257) * 0.055, 1, 0.7))];
}
function octopus() {
  const out = [ball(0.36, 0, 0.62, 0, 1, 1.05, 1), lathe([[0, 0.1], [0.2, 0.1], [0.3, 0.3], [0.32, 0.55], [0, 0.6]])];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39, q = (r, y, t) => V(Math.cos(a + t) * r, y, Math.sin(a + t) * r); let last; [[0.15, 0.22, 0, 0.1], [0.36, 0.12, 0.05, 0.095], [0.52, 0.08, 0.14, 0.08], [0.66, 0.07, 0.28, 0.066], [0.72, 0.1, 0.42, 0.052], [0.69, 0.19, 0.52, 0.04]].forEach(([r, y, t, w]) => { const p = q(r, y, t); if (last) out.push(tube([last.p, p], (last.w + w) / 2, 6, 16)); out.push(ball(w, p.x, p.y, p.z)); last = { p, w }; }); }
  for (const s of [-1, 1]) out.push(ball(0.085, s * 0.13, 0.7, 0.32), ball(0.04, s * 0.13, 0.71, 0.4)); out.push(tube([V(-0.08, 0.53, 0.345), V(0, 0.5, 0.355), V(0.08, 0.53, 0.345)], 0.014, 16, 10)); return out;
}
function cog() { // denture en chevrons, moyeu percé
  const Z = 18, T = Z * 4, R = 0.62, r = 0.5, half = 0.24, prof = i => { const a = (i + [0, 0.15, 0, 0.15][i % 4]) / T * Math.PI * 2, d = [r, R, R, r][i % 4]; return [Math.cos(a) * d, Math.sin(a) * d]; }, s = ring(T, prof); s.holes.push(new THREE.Path().absarc(0, 0, 0.13, 0, Math.PI * 2, true)); for (let k = 0; k < 6; k++) s.holes.push(new THREE.Path().absarc(Math.cos(k * Math.PI / 3) * 0.31, Math.sin(k * Math.PI / 3) * 0.31, 0.085, 0, Math.PI * 2, true));
  const g = new THREE.ExtrudeGeometry(s, { depth: half * 2, steps: 16, bevelEnabled: false, curveSegments: 28 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = (half - Math.abs(p.getZ(i) - half)) * 1.1, x = p.getX(i), y = p.getY(i); p.setXY(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)); } g.computeVertexNormals(); return [g.rotateX(-Math.PI / 2)];
}
function rook() {
  const wall = new THREE.Shape(); wall.absarc(0, 0, 0.36, 0, 0.72, false); wall.absarc(0, 0, 0.25, 0.72, 0, true); wall.closePath();
  return [lathe([[0, 0], [0.48, 0], [0.48, 0.1], [0.44, 0.16], [0.44, 0.2], [0.36, 0.26], [0.27, 0.42], [0.235, 0.7], [0.25, 0.92], [0.33, 1.0], [0.33, 1.05], [0.36, 1.08], [0.36, 1.22], [0.25, 1.22], [0.25, 1.14], [0, 1.14]], 96), ...[0, 1, 2, 3, 4, 5].map(i => move(solid(wall, 0.16, 0).rotateX(-Math.PI / 2).rotateY(i * Math.PI / 3), 0, 1.2, 0))];
}
// size : hauteur en unités de 100 mm ; open : pièce creuse, sans dessus
export const MODELS = {
  vase: { name: tl('Vase'), make: vase, size: 1.7, open: true }, mascotte: { name: tl('Mascotte TigerTag'), make: fromGear('mascotte'), size: 1.35 }, benchy: { name: 'Benchy', make: fromGear('benchy'), size: 0.95 }, cube: { name: tl('Cube de calibration'), make: fromGear('cube'), size: 0.6 },
  fusee: { name: tl('Fusée'), make: rocket, size: 1.6 }, sapin: { name: tl('Sapin'), make: tree, size: 1.6 }, cactus: { name: tl('Cactus'), make: cactus, size: 1.45 }, pieuvre: { name: tl('Pieuvre'), make: octopus, size: 0.95 },
  engrenage: { name: tl('Engrenage'), make: cog, size: 0.45 }, noeud: { name: tl('Nœud'), make: () => [new THREE.TorusKnotGeometry(0.42, 0.13, 220, 26, 2, 3)], size: 1.3 }, tour: { name: tl('Tour d’échecs'), make: rook, size: 1.45 },
};

const made = {};
export function model(id) { // construit une fois, au premier besoin
  if (made[id]) return made[id]; const t = MODELS[id] || MODELS.vase, src = t.make(), group = Array.isArray(src) ? new THREE.Group().add(...src.map(g => new THREE.Mesh(g))) : src, parts = [], b = new THREE.Box3(); group.updateMatrixWorld(true);
  group.traverse(o => { if (!o.isMesh || o.material.transparent || o.material.alphaTest || o.geometry.type === 'PlaneGeometry') return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); parts.push([g, o.matrixWorld.determinant() < 0]); g.computeBoundingBox(); b.union(g.boundingBox); });
  const k = t.size / (b.max.y - b.min.y), c = b.getCenter(V(0, 0, 0)), tris = []; // chaque triangle : 3 points et 3 normales, sens de rotation gardé pour distinguer trous et contours
  for (const [g, flip] of parts) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) { const t = [], q = flip ? [0, 2, 1] : [0, 1, 2]; for (const j of q) t.push((p.getX(i + j) - c.x) * k, (p.getY(i + j) - b.min.y) * k, (p.getZ(i + j) - c.z) * k); for (const j of q) t.push(n.getX(i + j), n.getY(i + j), n.getZ(i + j)); t.top = Math.max(t[1], t[4], t[7]); t.low = Math.min(t[1], t[4], t[7]); tris.push(t); } g.dispose(); }
  tris.sort((a, b) => a.top - b.top); const pos = new Float32Array(tris.length * 9), nor = new Float32Array(tris.length * 9); tris.forEach((t, i) => { pos.set(t.slice(0, 9), i * 9); nor.set(t.slice(9), i * 9); });
  const layers = Math.round(t.size / LAYER), under = h => { let a = 0, b = tris.length; while (a < b) { const m = (a + b) >> 1; if (tris[m].top <= h) a = m + 1; else b = m; } return a; };
  const slice = l => { // triangles à cheval sur la couche : on garde le bas, et leur trace donne les contours
    const h = l * LAYER, pos = [], nor = [], next = new Map(), key = p => `${Math.round(p[0] * 2e4)},${Math.round(p[2] * 2e4)}`;
    for (let i = under(h); i < tris.length; i++) {
      const t = tris[i]; if (t.low >= h) continue; const poly = [], cut = [];
      for (let j = 0; j < 3; j++) { const o = (j + 1) % 3, A = [...t.slice(j * 3, j * 3 + 3), ...t.slice(9 + j * 3, 12 + j * 3)], B = [...t.slice(o * 3, o * 3 + 3), ...t.slice(9 + o * 3, 12 + o * 3)], a = A[1] < h, b = B[1] < h; if (a) poly.push(A); if (a !== b) { const [U, W] = a ? [A, B] : [B, A], f = (h - U[1]) / (W[1] - U[1]), m = U.map((v, q) => v + (W[q] - v) * f); poly.push(m); cut[a ? 0 : 1] = m; } } // toujours du bas vers le haut : deux triangles voisins donnent le même point
      for (let j = 2; j < poly.length; j++) for (const q of [poly[0], poly[j - 1], poly[j]]) { pos.push(q[0], q[1], q[2]); nor.push(q[3], q[4], q[5]); }
      if (cut[0] && cut[1] && key(cut[0]) !== key(cut[1])) { const a = key(cut[1]); (next.get(a) || next.set(a, []).get(a)).push([cut[1], cut[0]]); }
    }
    const loops = []; for (const list of next.values()) while (list.length) { let s = list.pop(); const p = [s[0][0], s[0][2]], first = key(s[0]); for (let n = 0; n < 20000; n++) { const e = key(s[1]); if (e === first) break; p.push(s[1][0], s[1][2]); const l = next.get(e); if (!l?.length) break; s = l.pop(); } if (p.length >= 6) loops.push({ p: Float32Array.from(p) }); }
    for (const l of loops) { let a = 0; const p = l.p; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; l.area = a; }
    return { pos, nor, loops };
  };
  return made[id] = { id, pos, nor, layers, high: l => l * LAYER, count: l => under(l * LAYER) * 3, slice, open: !!t.open };
}
export const real = r => ({ id: 'reel', pos: r.pos, nor: r.nor, tool: r.tool, idx: r.idx, colours: r.colours, tools: [...new Set(r.tool)], layers: r.ends.length, high: l => l ? r.tops[l - 1] : 0, count: l => l ? r.ends[l - 1] : 0, slice: l => ({ pos: [], nor: [], loops: l ? r.loops[l - 1] : [] }) });

const within = (p, x, y) => { let c = false; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
// dessus de la couche en cours : contours pleins moins leurs trous -> [x, z, x, z…] par triangle, avec la buse de chacun
export function lid(loops) {
  const signed = loops.some(l => l.hole === undefined), sign = signed && Math.sign(loops.reduce((a, l) => Math.abs(l.area) > Math.abs(a) ? l.area : a, 0)), hole = l => signed ? Math.sign(l.area) !== sign : l.hole, out = [], tools = [], size = l => { let a = 0; const p = l.p; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a); };
  const outer = loops.filter(l => !hole(l)).map(l => ({ l, s: size(l), holes: [] })); for (const l of loops.filter(hole)) { const o = outer.filter(o => within(o.l.p, l.p[0], l.p[1])).sort((a, b) => a.s - b.s)[0]; if (o) o.holes.push(l); }
  const pts = l => { const o = []; for (let i = 0; i < l.p.length; i += 2) o.push(new THREE.Vector2(l.p[i], l.p[i + 1])); return o; };
  for (const { l, holes } of outer) { let c = pts(l); const hs = holes.map(pts); if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); hs.forEach(h => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); }); const all = [...c, ...hs.flat()]; for (const f of THREE.ShapeUtils.triangulateShape(c, hs)) { for (const i of [f[0], f[2], f[1]]) out.push(all[i].x, all[i].y); tools.push(l.tool || 0); } }
  return { pts: out, tools };
}

// ── Impression en cours : fichier gardé par l'intégration Bambu Lab, lu avec la session de l'utilisateur ──
const bare = s => String(s || '').toLowerCase().replace(/\.(gcode|3mf)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export async function current(h, device, task, layers) {
  const r = await h.fetchWithAuth('/api/bambu_lab/print_history'); if (!r.ok) return null;
  const files = ((await r.json()).files || []).filter(f => f.printer_device_id === device && bare(f.filename.replace(/^\d+-/, '')) === bare(task) && f.size < 8e7); // les plus récents d'abord
  for (const f of files.slice(0, 3)) {
    const q = await h.fetchWithAuth(`/api/bambu_lab/file_cache/${f.path.split('/').map(encodeURIComponent).join('/')}`); if (!q.ok) continue; const buf = await q.arrayBuffer(), w = new Worker(new URL('lecteur.js', import.meta.url), { type: 'module' });
    try { const { r, error } = await new Promise((ok, no) => { w.onmessage = e => ok(e.data); w.onerror = e => no(new Error(e.message || 'lecture impossible')); w.postMessage({ buf, layers }, [buf]); }); if (error) console.warn('Impression illisible :', error); if (r) return real(r); } finally { w.terminate(); }
  }
  return null;
}
