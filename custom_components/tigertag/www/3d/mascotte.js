// Mascotte TigerTag en figurine : tigre en sweat à capuche, médaille au cou. 1 unité = 100 mm, posée sur y = 0, face vers +z.
// Tête, bras, queue et sweat d'après les illustrations officielles ; jambes et dos interprétés (aucune vue officielle).
// Les volumes sont des champs de distance fondus entre eux puis maillés ; les rayures sont des découpes nettes posées dessus.
import * as THREE from 'three';
import { phys, printed, reg } from './parts.js';
import { tl } from './i18n.js';

// ── Champs de distance ──────────────────────────────────────────────────────
const { min, max, sin, cos, PI, abs, sqrt } = Math, hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z), V = (x, y, z) => new THREE.Vector3(x, y, z);
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { x = (x - cx) / rx; y = (y - cy) / ry; z = (z - cz) / rz; const k = hypot(x, y, z); return k * (k - 1) / (hypot(x / rx, y / ry, z / rz) + 1e-9); };
const cone = ([ax, ay, az], [bx, by, bz], r1, r2 = r1) => { const X = bx - ax, Y = by - ay, Z = bz - az, L = X * X + Y * Y + Z * Z; return (x, y, z) => { x -= ax; y -= ay; z -= az; const t = max(0, min(1, (x * X + y * Y + z * Z) / L)); return hypot(x - X * t, y - Y * t, z - Z * t) - r1 - (r2 - r1) * t; }; };
const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const chain = (pts, r, k = 0.02) => blend(k, ...pts.slice(1).map((p, i) => cone(pts[i], p, r[i] ?? r, r[i + 1] ?? r)));
const grad = (f, x, y, z, e = 0.001) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), k = 1 / (4 * e); return V((a - b - c + d) * k, (c + d - a - b) * k, (b + d - a - c) * k); }; // 4 mesures en tétraèdre
const twice = fn => [-1, 1].forEach(fn);

// ── Maillage : tout est rangé par matière, une matière = un seul mesh ───────
let store; const pose = new THREE.Matrix4();
function push(key, pos, nor, idx) {
  const s = store[key] ??= { p: [], n: [], i: [] }, o = s.p.length / 3, nm = new THREE.Matrix3().getNormalMatrix(pose);
  pos.forEach((p, i) => { s.p.push(...p.clone().applyMatrix4(pose)); s.n.push(...nor[i].clone().applyMatrix3(nm).normalize()); }); for (const i of idx) s.i.push(i + o);
}
function skin(key, f, lo, hi, s) { // surface d'un champ, par « surface nets »
  const [nx, ny, nz] = lo.map((a, i) => Math.ceil((hi[i] - a) / s) + 1), at = (i, j, k) => i + nx * (j + ny * k), v = new Float32Array(nx * ny * nz), cell = new Int32Array(v.length).fill(-1), pos = [], idx = [];
  const B = 5; for (let c = 0; c < nz; c += B) for (let b = 0; b < ny; b += B) for (let a = 0; a < nx; a += B) { // par blocs : ceux loin de la surface ne sont mesurés qu'une fois
    const d = f(lo[0] + (a + 2) * s, lo[1] + (b + 2) * s, lo[2] + (c + 2) * s), far = abs(d) > s * 7;
    for (let k = c; k < min(nz, c + B); k++) for (let j = b; j < min(ny, b + B); j++) for (let i = a; i < min(nx, a + B); i++) v[at(i, j, k)] = far ? d : f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (abs(v[at(i, j, k)]) > s * 4) continue; let c = 0, x = 0, y = 0, z = 0; const q = m => v[at(i + (m & 1), j + (m >> 1 & 1), k + (m >> 2))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = q(a), r = q(a | b); if (p < 0 !== r < 0) { const t = p / (p - r); c++; x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); } }
    if (!c) continue; const p = V(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s);
    for (let r = 0; r < 2; r++) { const g = grad(f, p.x, p.y, p.z), d = f(p.x, p.y, p.z) / max(g.lengthSq(), 0.3); if (abs(d) < s) p.addScaledVector(g, -d); }
    cell[at(i, j, k)] = pos.push(p) - 1;
  }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if (cell[at(i, j, k)] >= 0) for (let a = 0; a < 3; a++) {
    const o = at(i, j, k), p = v[o] < 0, r = v[o + step[a]] < 0; if (p === r) continue;
    const u = step[(a + 1) % 3], w = step[(a + 2) % 3], [A, B, C, D] = [cell[o - u - w], cell[o - w], cell[o], cell[o - u]]; idx.push(...(p ? [A, B, C, A, C, D] : [A, C, B, A, D, C]));
  }
  push(key, pos, pos.map(p => grad(f, p.x, p.y, p.z)), idx);
}
// découpe : contour 2D triangulé, affiné (arêtes ≤ h), projeté sur la surface par map(u, v) → { p, n }, en relief de t (nombre, ou fonction de la distance au bord)
function inlay(key, map, pts, t, h, holes = []) {
  const flat = [...pts, ...holes.flat()].map(p => [...p]), vec = q => q.map(p => new THREE.Vector2(...p)); let tri = THREE.ShapeUtils.triangulateShape(vec(pts), holes.map(vec));
  for (let again = true, n = 0; again && n < 9; n++) { // coupe chaque arête trop longue en son milieu, sans fissure
    again = false; const mid = new Map(), cut = (a, b) => { if (hypot(flat[a][0] - flat[b][0], flat[a][1] - flat[b][1]) <= h) return -1; const k = min(a, b) + '_' + max(a, b); if (!mid.has(k)) mid.set(k, flat.push([(flat[a][0] + flat[b][0]) / 2, (flat[a][1] + flat[b][1]) / 2]) - 1); again = true; return mid.get(k); };
    tri = tri.flatMap(([a, b, c]) => { for (let r = 0; r < 3; r++) { const x = cut(a, b), y = cut(b, c), z = cut(c, a); if (x >= 0 && y >= 0 && z >= 0) return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; if (x >= 0 && y >= 0) return [[a, x, c], [x, y, c], [x, b, y]]; if (x >= 0 && z < 0) return [[a, x, c], [x, b, c]]; [a, b, c] = [b, c, a]; } return [[a, b, c]]; });
  }
  const relief = typeof t === 'function', q = flat.map(p => map(...p)), pos = q.map((o, i) => o.p.clone().addScaledVector(o.n, relief ? t(-inside(pts, ...flat[i])) : t)), nor = q.map(o => o.n);
  let up = 0; for (const f of tri) { const [d, e, g] = f.map(i => pos[i]); up += Math.sign(e.clone().sub(d).cross(g.clone().sub(d)).dot(nor[f[0]])); } if (up < 0) tri = tri.map(f => [f[0], f[2], f[1]]);
  if (relief) { const g = new THREE.BufferGeometry().setFromPoints(pos); g.setIndex(tri.flat()); g.computeVertexNormals(); return push(key, pos, pos.map((_, i) => V(0, 0, 0).fromBufferAttribute(g.attributes.normal, i)), tri.flat()); }
  push(key, pos, nor, tri.flat());
  const edge = new Set(tri.flatMap(f => f.map((a, i) => a + '_' + f[(i + 1) % 3]))), wp = [], wn = [], wi = []; // tranche
  for (const e of edge) { const [a, b] = e.split('_').map(Number); if (edge.has(b + '_' + a)) continue; const A = pos[a], B = pos[b], n = B.clone().sub(A).cross(nor[a]).normalize(), o = wp.length; wp.push(A, B, B.clone().addScaledVector(nor[b], -t - 0.006), A.clone().addScaledVector(nor[a], -t - 0.006)); wn.push(n, n, n, n); wi.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  push(key, wp, wn, wi);
}
function inside(poly, x, y) { // distance signée à un contour, négative dedans
  let d = 1e9, s = 1; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))); d = min(d, hypot(wx - ex * t, wy - ey * t)); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) s = -s; }
  return s * d;
}
const hit = (f, o, d) => { let t = 0; for (let i = 0; i < 48; i++) { const q = f(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); t -= q * 0.8; if (abs(q) < 2e-5) break; } const p = o.clone().addScaledVector(d, t); return { p, n: grad(f, p.x, p.y, p.z).normalize() }; };
const radial = (f, o, back = 1) => (a, b) => { const t = hypot(a, b) || 1e-9, s = sin(t) / t; return hit(f, o, V(a * s * back, b * s, cos(t) * back)); }; // angles autour du centre, vus de face (ou de dos)
const front = (f, z0 = 0) => (x, y) => hit(f, V(x, y, z0), V(0, 0, 1));
const around = (f, pts, ref) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); return (a, t) => { t = max(0, min(1, t)); const T = c.getTangentAt(t), n = ref.clone().addScaledVector(T, -ref.dot(T)).normalize(), b = T.clone().cross(n); return hit(f, c.getPointAt(t), n.multiplyScalar(cos(a)).addScaledVector(b, sin(a))); }; }; // a : angle autour du membre, t : position le long

// ── Tracés ──────────────────────────────────────────────────────────────────
const oval = (x, y, rx, ry, rot = 0, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, u = rx * cos(a), w = ry * sin(a); return [x + u * cos(rot) - w * sin(rot), y + u * sin(rot) + w * cos(rot)]; });
const curve = (pts, n = 48) => new THREE.CatmullRomCurve3(pts.map(p => V(...p, 0)), true, 'centripetal').getPoints(n).slice(0, -1).map(p => [p.x, p.y]);
function claw(a, b, w, bend = 0, wedge = false, n = 12) { // rayure en griffe : pointue aux deux bouts, ou large au départ
  const X = b[0] - a[0], Y = b[1] - a[1], L = hypot(X, Y), one = s => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = bend * 4 * t * (1 - t), e = s * w / 2 * (wedge ? (1 - t) ** 0.7 : max(0, sin(PI * t)) ** 0.75); return [a[0] + X * t - Y / L * (c + e), a[1] + Y * t + X / L * (c + e)]; });
  const p = [...one(1), ...one(-1).reverse()]; return p.filter((q, i) => hypot(q[0] - p[(i + 1) % p.length][0], q[1] - p[(i + 1) % p.length][1]) > 1e-5);
}

// ── Tête ────────────────────────────────────────────────────────────────────
const TILT = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.04, 0, 0.13)).setPosition(-0.012, 0.838, 0.02);
function head() {
  pose.copy(TILT);
  const face = blend(0.09, ell(0, 0.015, 0, 0.295, 0.25, 0.245), ell(-0.15, -0.075, 0.03, 0.175, 0.15, 0.175), ell(0.15, -0.075, 0.03, 0.175, 0.15, 0.175), ell(0, -0.09, 0.17, 0.135, 0.095, 0.11), ell(0, -0.165, 0.11, 0.12, 0.075, 0.11));
  const O = V(0, -0.02, 0), map = radial(face, O), nape = radial(face, O, -1), z = front(face), F = pts => pts.map(([x, y]) => { const d = z(x, y).p.sub(O).normalize(), t = Math.acos(d.z), r = hypot(d.x, d.y) || 1e-9; return [d.x / r * t, d.y / r * t]; }); // F : dessin vu de face → angles
  const arc = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => V(...p, 0))).getPoints(n).slice(0, -1).map(p => [p.x, p.y]);
  const mouth = F([...arc([[-0.098, -0.104], [-0.075, -0.113], [-0.05, -0.121], [-0.025, -0.121], [0, -0.113]], 8), ...arc([[0, -0.113], [0.025, -0.121], [0.05, -0.121], [0.075, -0.113], [0.098, -0.104]], 8), ...arc([[0.098, -0.104], [0.091, -0.138], [0.07, -0.171], [0.036, -0.194], [0, -0.201], [-0.036, -0.194], [-0.07, -0.171], [-0.091, -0.138], [-0.098, -0.104]], 28)]);
  const tufts = (len, w, dz, back) => [-1, 1].flatMap(s => [[0.0, -0.02, 0.93], [-0.075, -0.115, 1.05], [-0.145, -0.205, 0.9]].map(([y0, y1, l]) => chain([[s * 0.2, y0, dz], [s * (0.2 + len * l * 0.6), y0 * 0.6 + y1 * 0.4 - 0.012, dz - back * 0.35], [s * (0.2 + len * l), y1, dz - back]], [w, w * 0.55, 0.004], 0.015))); // mèches des joues, couchées vers l'arrière
  const carve = (x, y, zz) => { const d = face(x, y, zz); if (zz < 0.1 || d < -0.12 || d > 0.05) return d; const q = hypot(x, y + 0.02) || 1e-9, r = hypot(q, zz), t = Math.acos(zz / r); return max(d, -max(inside(mouth, x / q * t, (y + 0.02) / q * t) * r, -d - 0.085)); }; // bouche creusée
  skin('orange', blend(0.012, carve, ...tufts(0.215, 0.078, 0.005, 0.08)), [-0.46, -0.31, -0.3], [0.46, 0.32, 0.33], 0.015);
  skin('white', blend(0.006, ...tufts(0.193, 0.068, 0.042, 0.055)), [-0.43, -0.29, -0.09], [0.43, 0.14, 0.15], 0.014);
  // masque blanc : passe sous les yeux, remonte sur les joues en mèches
  const half = [[0.13, -0.035], [0.27, -0.13], [0.42, -0.2], [0.62, -0.16], [0.82, -0.02], [1.02, 0.2], [1.08, 0.08], [1.32, 0.17], [1.36, 0.02], [1.56, 0.0], [1.52, -0.2], [1.6, -0.34], [1.46, -0.5], [1.44, -0.68], [1.22, -0.84], [0.95, -1.0], [0.6, -1.35]];
  inlay('white', map, [...half, ...half.map(([x, y]) => [-x, y]).reverse()], 0.005, 0.09, [mouth]);
  inlay('black', map, mouth, d => 0.008 - 0.075 * min(1, max(0, d) / 0.11) ** 0.7, 0.028);
  inlay('tongue', map, curve(F([[-0.057, -0.163], [-0.03, -0.146], [0, -0.151], [0.03, -0.146], [0.057, -0.163], [0.04, -0.184], [0, -0.193], [-0.04, -0.184]])), d => -0.055 + 0.04 * min(1, max(0, d) / 0.05) ** 0.5, 0.016);
  // sillon et sourire
  inlay('black', map, F(claw([0, -0.066], [0, -0.12], 0.016, 0, true, 6)), 0.009, 0.05);
  twice(s => { const lip = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [s * (0.004 + 0.118 * t), -0.116 - 0.012 * sin(PI * min(1, t * 1.6)) + 0.036 * t ** 2.4]; }), w = i => 0.0065 * (0.75 + 0.5 * sin(PI * i / 12)); inlay('black', map, F([...lip.map(([x, y], i) => [x, y + w(i)]), ...lip.map(([x, y], i) => [x, y - w(i)]).reverse()]), 0.009, 0.05); inlay('black', map, F(claw([s * 0.112, -0.07], [s * 0.138, -0.09], 0.013, s * 0.004)), 0.009, 0.05); });
  twice(s => { // yeux : tache blanche, cerne noir, globe, pupille et reflets
    const x = s * 0.122; inlay('white', map, F(oval(x, 0.038, 0.072, 0.082, -s * 0.1)), 0.008, 0.07); inlay('black', map, F(oval(x - s * 0.006, 0.028, 0.059, 0.067, -s * 0.08)), 0.012, 0.06);
    inlay('eye', map, F(oval(x - s * 0.006, 0.028, 0.051, 0.059, -s * 0.08)), 0.015, 0.06); inlay('gloss', map, F(oval(x - s * 0.012, 0.02, 0.0445, 0.051)), d => 0.013 + 0.012 * min(1, max(0, d) / 0.12) ** 0.5, 0.022);
    inlay('eye', map, F(oval(x - s * 0.013 - 0.014, 0.039, 0.0145, 0.0155)), 0.0275, 0.05); inlay('eye', map, F(oval(x - s * 0.013 + 0.017, 0.002, 0.006, 0.0065, 0, 20)), 0.026, 0.05);
    inlay('black', map, F(curve([[x - s * 0.048, 0.128], [x - s * 0.03, 0.15], [x + s * 0.002, 0.161], [x + s * 0.034, 0.15], [x + s * 0.052, 0.12], [x + s * 0.046, 0.115], [x + s * 0.025, 0.129], [x - s * 0.004, 0.136], [x - s * 0.03, 0.127], [x - s * 0.042, 0.118]])), 0.014, 0.06); // sourcil
    const c = (...q) => inlay('black', map, claw(...q), 0.01, 0.1), m = (a, b) => [s * a, b]; // joue : grande griffe et ses pointes
    c(m(0.93, 0.3), m(0.86, -0.42), 0.17, -s * 0.05); c(m(0.98, 0.02), m(0.7, -0.2), 0.12, -s * 0.03, true); c(m(0.98, -0.14), m(0.64, -0.42), 0.13, -s * 0.03, true); c(m(1.0, -0.22), m(0.66, -0.62), 0.15, -s * 0.05, true);
  });
  skin('gloss', blend(0.02, ell(0, -0.044, 0.272, 0.046, 0.023, 0.026), ell(0, -0.058, 0.27, 0.022, 0.021, 0.024)), [-0.06, -0.1, 0.22], [0.06, 0, 0.32], 0.006); // truffe
  // front, dessus et arrière du crâne
  const b = (...q) => inlay('black', map, claw(...q), 0.007, 0.13), d = (...q) => inlay('black', nape, claw(...q), 0.007, 0.13);
  b([0.02, 1.75], [0, 0.5], 0.17, 0.02); b([-0.42, 0.72], [0.4, 0.74], 0.13, 0.08); b([-0.56, 0.98], [0.54, 1.0], 0.15, 0.1);
  twice(s => { b([s * 0.12, 1.42], [s * 0.72, 1.24], 0.16, s * 0.07, true); for (const [y, l, k] of [[0.98, 0.78, 0.2], [0.55, 0.88, 0.2], [0.12, 0.8, 0.19]]) d([s * 0.1, y], [s * l, y - 0.25], k, s * 0.1, true); d([s * 1.36, 0.34], [s * 0.96, 0.06], 0.15, s * 0.05); d([s * 1.28, -0.02], [s * 0.9, -0.26], 0.14, s * 0.05); });
  d([0, 1.5], [0, -0.35], 0.2);
  skin('black', blend(0.012, cone([0, 0.25, 0.02], [-0.035, 0.306, 0.035], 0.026, 0.004), cone([0.012, 0.25, 0], [0.012, 0.322, 0.012], 0.026, 0.004), cone([0.03, 0.248, 0], [0.055, 0.296, 0.012], 0.024, 0.004)), [-0.07, 0.2, -0.05], [0.09, 0.34, 0.08], 0.0095); // épi
  twice(s => { // oreilles : dos orange, creux noir et blanc, mèches
    pose.copy(TILT).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, s * 0.22, -s * 0.5)).setPosition(s * 0.228, 0.205, -0.02));
    const shell = ell(0, 0, 0, 0.118, 0.12, 0.055), dish = ell(0, -0.005, 0.085, 0.1, 0.1, 0.065), ear = (x, y, zz) => -smin(-shell(x, y, zz), dish(x, y, zz), 0.015), on = front(ear, -0.01), rear = (x, y) => hit(ear, V(x, y, 0), V(0, 0, -1));
    skin('orange', ear, [-0.14, -0.14, -0.08], [0.14, 0.14, 0.08], 0.0125);
    inlay('black', on, oval(s * 0.004, -0.014, 0.097, 0.092), 0.004, 0.03); inlay('white', on, oval(s * 0.004, -0.022, 0.074, 0.07), 0.009, 0.03);
    for (const [y, l, q] of [[-0.02, 0.085, 0.03], [-0.052, 0.075, 0.026]]) inlay('black', on, claw([-s * 0.078, y - 0.012], [-s * 0.078 + s * l, y + 0.018], q, s * 0.012, true), 0.014, 0.03);
    inlay('black', rear, claw([-0.085, 0.045], [0.085, 0.045], 0.04, 0.03), 0.006, 0.03);
  });
}

// ── Corps ───────────────────────────────────────────────────────────────────
function body() {
  pose.identity();
  // jambes, bassin, queue
  const leg = s => blend(0.05, cone([s * 0.068, 0.24, 0], [s * 0.098, 0.07, 0], 0.074, 0.07), ell(0, 0.235, 0, 0.135, 0.06, 0.12));
  const TAIL = [[0, 0.24, -0.1], [-0.07, 0.19, -0.2], [-0.2, 0.18, -0.27], [-0.32, 0.27, -0.27], [-0.355, 0.4, -0.24], [-0.32, 0.5, -0.22], [-0.355, 0.585, -0.21]], tc = new THREE.CatmullRomCurve3(TAIL.map(p => V(...p))), tail = chain(tc.getPoints(18).map(p => p.toArray()), 0.042, 0.004);
  skin('orange', blend(0.03, leg(-1), leg(1)), [-0.2, 0.02, -0.17], [0.2, 0.33, 0.17], 0.013); skin('orange', tail, [-0.43, 0.1, -0.37], [0.06, 0.65, -0.03], 0.0125);
  const ring = around(tail, TAIL, V(0, 0, 1)); for (const [t, w] of [[0.24, 0.055], [0.4, 0.06], [0.56, 0.06], [0.71, 0.06]]) inlay('black', ring, [[-PI, t], [-PI * 0.5, t - 0.012], [0, t], [PI * 0.5, t - 0.012], [PI, t], [PI, t + w], [PI * 0.5, t + w + 0.014], [0, t + w], [-PI * 0.5, t + w + 0.014], [-PI, t + w]], 0.005, 0.3);
  skin('black', chain(tc.getPoints(40).slice(33).map(p => p.toArray()), 0.047, 0.004), [-0.44, 0.42, -0.3], [-0.25, 0.66, -0.13], 0.011);
  twice(s => {
    const x = s * 0.105, foot = blend(0.012, blend(0.04, ell(x, 0.052, 0.02, 0.078, 0.062, 0.095), ell(x, 0.04, 0.085, 0.08, 0.05, 0.07)), ...[-1, 0, 1].map(i => ell(x + i * 0.048 + s * 0.004, 0.042, 0.135 - abs(i) * 0.014, 0.03, 0.04, 0.036)));
    skin('white', (a, b, c) => max(foot(a, b, c), -b), [x - 0.11, -0.02, -0.1], [x + 0.11, 0.14, 0.2], 0.0125);
    const l = around(leg(s), [[s * 0.09, 0.27, 0], [s * 0.098, 0.05, 0]], V(s, 0, 0)); for (const [t, a] of [[0.4, 1.6], [0.64, 1.45]]) inlay('black', l, claw([-a, t + 0.06], [a, t + 0.06], 0.13, -0.05, false, 16), 0.005, 0.25);
  });
  // sweat : corps, ourlet, col et capuche
  const torso = blend(0.06, ell(0, 0.345, 0, 0.178, 0.17, 0.158), ell(0, 0.5, -0.005, 0.15, 0.115, 0.125), cone([-0.12, 0.492, 0], [0.12, 0.492, 0], 0.07)), cloth = (x, y, z) => -smin(-torso(x, y, z), y - 0.235, 0.02);
  const hem = (x, y, z) => hypot(max(0, hypot(x / 0.158, z / 0.139) - 1) * 0.148, (y - 0.243) * 0.75) - 0.02;
  const loop = [[0, 0.468, 0.135], [0.065, 0.518, 0.142], [0.14, 0.578, 0.108], [0.19, 0.612, 0.02], [0.155, 0.612, -0.09], [0.07, 0.594, -0.15], [0, 0.588, -0.165]], rad = [0.017, 0.028, 0.043, 0.05, 0.052, 0.052, 0.052], other = loop.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z]);
  const ringPts = new THREE.CatmullRomCurve3([...loop, ...other.slice(0, -1)].map(p => V(...p)), true).getPoints(72).map(p => p.toArray()), hood = blend(0.05, chain(ringPts, ringPts.map((_, i) => { const u = min(i, 72 - i) / 6, j = min(5, Math.floor(u)); return rad[j] + (rad[j + 1] - rad[j]) * (u - j); }), 0.002), ell(0, 0.54, -0.165, 0.15, 0.09, 0.062), cone([0, 0.5, -0.178], [0, 0.43, -0.172], 0.06, 0.036));
  for (const [f, y0, y1] of [[cloth, 0.2, 0.65], [hem, 0.19, 0.3], [hood, 0.36, 0.7]]) skin('sweat', f, [-0.28, y0, -0.28], [0.28, y1, 0.2], 0.015); // trois pièces : raccords nets
  const chest = front(torso); inlay('white', chest, [[-0.085, 0.565], [0, 0.46], [0.085, 0.565]], 0.006, 0.04); skin('white', ell(0, 0.565, 0.02, 0.105, 0.07, 0.115), [-0.13, 0.47, -0.12], [0.13, 0.66, 0.16], 0.015);
  inlay('sweat', chest, [[-0.07, 0.338], [0.07, 0.338], [0.112, 0.285], [0.112, 0.262], [-0.112, 0.262], [-0.112, 0.285]], 0.015, 0.04); // poche
  twice(s => { // ruban et cordons
    inlay('ribbon', chest, [[s * 0.112, 0.53], [s * 0.066, 0.53], [s * 0.003, 0.395], [s * 0.04, 0.38]], 0.012, 0.04);
    const X = s * 0.106, on = y => { const p = chest(X + s * (0.46 - y) * 0.06, y).p; return [p.x, p.y, p.z + 0.009]; }, a = on(0.48), b = on(0.385), c = on(0.352);
    skin('orange', blend(0.006, chain([a, b, c], 0.0095, 0.004), ell(b[0], b[1], b[2] + 0.004, 0.0165, 0.0165, 0.0165)), [min(a[0], c[0]) - 0.03, 0.33, a[2] - 0.05], [max(a[0], c[0]) + 0.03, 0.5, c[2] + 0.04], 0.006);
  });
  // médaille
  const m = chest(0, 0.352).p, disc = new THREE.LatheGeometry([[0, 0], [0.058, 0], [0.066, 0.004], [0.066, 0.015], [0.062, 0.02], [0.054, 0.02], [0.05, 0.0145], [0.0435, 0.0145], [0.041, 0.0175], [0, 0.0175]].map(p => new THREE.Vector2(...p)), 56), list = a => Array.from({ length: a.count }, (_, i) => V(0, 0, 0).fromBufferAttribute(a, i));
  pose.makeRotationX(PI / 2 - 0.05).setPosition(0, 0.352, m.z + 0.012); push('medal', list(disc.attributes.position), list(disc.attributes.normal), disc.index.array); pose.identity();
  // bras : l'un salue, l'autre poing sur la hanche
  const UP = [[0.14, 0.492, 0], [0.24, 0.44, 0.015], [0.335, 0.435, 0.04], [0.425, 0.51, 0.075], [0.47, 0.585, 0.095]], HIP = [[-0.14, 0.492, 0], [-0.265, 0.462, -0.01], [-0.345, 0.385, 0.01], [-0.31, 0.305, 0.065], [-0.222, 0.285, 0.12]];
  for (const pts of [UP, HIP]) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), arm = chain(c.getPoints(14).map(p => p.toArray()), Array.from({ length: 15 }, (_, i) => 0.064 - 0.014 * (i / 14) ** 1.6), 0.01), lo = [0, 1, 2].map(i => min(...pts.map(p => p[i])) - 0.11), hi = [0, 1, 2].map(i => max(...pts.map(p => p[i])) + 0.11);
    skin('orange', arm, lo, hi, 0.015); const end = c.getPointAt(0.93), dir = c.getTangentAt(0.95), [e, f] = [-0.018, 0.034].map(k => end.clone().addScaledVector(dir, k).toArray()); skin('sweat', cone(e, f, 0.0605), lo, hi, 0.0095); // poignet
    const l = around(arm, pts, V(0, pts === UP ? 0 : 0.2, 1)); for (const [t, a0, a1] of [[0.32, -2.5, 0.5], [0.45, -0.4, pts === UP ? 2.3 : 0.9], [0.57, pts === UP ? -2.4 : -1.7, 0.4], [0.7, -0.5, pts === UP ? 2.2 : 1.5], [0.79, -2.5, 0.3]]) inlay('black', l, claw([a0, t - 0.02], [a1, t + 0.03], 0.075, 0.035, false, 16), 0.005, 0.25);
  }
  const w = (x, y, z) => [0.496 + x, 0.665 + y, 0.118 + z], k = (x, y, z) => [-0.178 + x, 0.29 + y, 0.15 + z]; // main ouverte, poing
  skin('white', blend(0.016, ell(...w(0, -0.005, 0), 0.062, 0.06, 0.042), cone(w(-0.03, 0.03, 0), w(-0.05, 0.085, 0.006), 0.026, 0.023), cone(w(0.002, 0.035, 0), w(0.006, 0.105, 0.008), 0.027, 0.024), cone(w(0.034, 0.025, 0), w(0.062, 0.08, 0.006), 0.026, 0.023), cone(w(-0.035, -0.015, 0.008), w(-0.088, 0.012, 0.022), 0.026, 0.022)), w(-0.13, -0.09, -0.07), w(0.11, 0.15, 0.07), 0.0105);
  skin('white', blend(0.016, ell(...k(0, 0, 0), 0.055, 0.052, 0.045), ...[0.034, 0.002, -0.03].map((y, i) => cone(k(-0.005, y, 0.024), k(0.04 - i * 0.004, y - 0.004, 0.018), 0.0205)), cone(k(-0.03, 0.035, 0.02), k(0.008, 0.052, 0.024), 0.019, 0.017)), k(-0.08, -0.08, -0.07), k(0.09, 0.09, 0.08), 0.0105);
}

let ready; // les géométries ne dépendent pas des couleurs : construites une fois, partagées par toutes les figurines
function geometries() {
  if (ready) return ready; store = {}; head(); body();
  ready = Object.entries(store).map(([key, s]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(s.p.length / 3 * 2), 2)); g.setIndex(s.i); return [key, g]; }); store = null; return ready;
}
export function mascotte(g, { color, color2 }) {
  const mat = { roughness: 0.66, specularIntensity: 0.3, clearcoat: 0 }, gloss = { roughness: 0.22, specularIntensity: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.1 }, mats = {
    orange: printed('#d25200', mat), white: printed('#ffffff', mat), black: printed('#060505', mat), sweat: printed(color, mat), gloss: phys({ color: '#040404', ...gloss }), eye: phys({ color: '#ffffff', ...gloss }),
    tongue: phys({ color: '#dc2a2e', roughness: 0.35, clearcoat: 0.5 }), ribbon: phys({ color: '#b40000', roughness: 0.85, specularIntensity: 0.25 }), medal: phys({ color: color2, metalness: 0.35, roughness: 0.3, clearcoat: 0.5 }) };
  for (const [key, q] of geometries()) g.add(reg(new THREE.Mesh(q, mats[key]))); return {};
}
// entrée prête pour GEAR : rect = emprise au sol [x0, x1, z0, z1], c = couleurs de départ
export const MASCOTTE = { name: tl('Mascotte TigerTag'), build: mascotte, rect: [-0.43, 0.59, -0.33, 0.32], c: ['#0026b8', '#ffb000'], names: [tl('Sweat'), tl('Médaille')], turn: 0 };
