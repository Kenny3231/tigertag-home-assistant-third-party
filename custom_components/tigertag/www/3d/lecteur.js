// Lit une impression Bambu Lab (.gcode.3mf : une archive zip) et en tire les parois visibles, couche par couche. Tourne à part (Worker) : la page reste fluide.
// Reçoit { buf, layers } (nombre de couches annoncé par l'imprimante) ; rend null si aucun plateau du fichier n'a ce nombre de couches.
const MM = 0.01, BUDGET = 60000, ROWS = 24000; // 1 unité = 100 mm ; points de paroi et lignes de dessus gardés au plus
const WALL = new Set(['Outer wall', 'Overhang wall', 'Prime tower', 'Support', 'Support interface', 'Support transition']), TOP = new Set(['Top surface', 'Brim', 'Skirt']);

function entries(buf) { // table des fichiers de l'archive
  const d = new DataView(buf); let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('archive illisible');
  const out = []; for (let n = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true); n--;) {
    const l = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true); out.push({ name: new TextDecoder().decode(new Uint8Array(buf, p + 46, l)), packed: d.getUint16(p + 10, true) === 8, start: at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), size: d.getUint32(p + 20, true) });
    p += 46 + l + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return out;
}
async function* lines(buf, f) { // le texte peut dépasser 80 Mo : lu au fil de l'eau, par paquets de lignes
  let s = new Blob([new Uint8Array(buf, f.start, f.size)]).stream(); if (f.packed) s = s.pipeThrough(new DecompressionStream('deflate-raw'));
  const r = s.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
  try { for (;;) { const { done, value } = await r.read(); if (done) break; const l = (rest + value).split('\n'); rest = l.pop(); yield l; } yield [rest]; } finally { r.cancel().catch(() => {}); }
}
// points d'une ligne qui s'en écartent de plus de tol
function thin(p, tol) {
  const n = p.length / 2; if (n < 3) return p; const keep = new Uint8Array(n), todo = [0, n - 1]; keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const b = todo.pop(), a = todo.pop(), x = p[2 * a], y = p[2 * a + 1], X = p[2 * b] - x, Y = p[2 * b + 1] - y, L = X * X + Y * Y; let far = tol * tol, k = -1;
    for (let i = a + 1; i < b; i++) { const u = p[2 * i] - x, v = p[2 * i + 1] - y, t = L ? Math.max(0, Math.min(1, (u * X + v * Y) / L)) : 0, d = (u - X * t) ** 2 + (v - Y * t) ** 2; if (d > far) { far = d; k = i; } }
    if (k > 0) { keep[k] = 1; todo.push(a, k, k, b); }
  }
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(p[2 * i], p[2 * i + 1]); return o;
}
const cross = (p, x, y) => { let c = false; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };

async function read(buf, f, want) {
  const layers = [], colours = []; let area = null, cur = null, kind = '', x = 0, y = 0, e = 0, rel = true, tool = 0, line = null, outer = false;
  const flush = () => { if (line && line.length > 2 && cur) { const n = line.length, top = TOP.has(kind), closed = !top && n > 6 && Math.hypot(line[0] - line[n - 2], line[1] - line[n - 1]) < 0.6; if (!top || Math.hypot(line[0] - line[n - 2], line[1] - line[n - 1]) > 0.4) cur.polys.push({ p: thin(line, 0.02), top, closed: closed && outer, tool }); } line = null; outer = false; };
  for await (const block of lines(buf, f)) for (const l of block) {
    const c = l.charCodeAt(0);
    if (c === 59) { // commentaires du trancheur (Bambu Studio et Orca)
      let m; if (l.length > 4000 && !l.startsWith('; filament')) continue;
      if ((m = /^; ?(?:FEATURE|TYPE): ?(.*)/.exec(l))) { const k = m[1].trim(); if (!(WALL.has(k) && WALL.has(kind))) flush(); kind = k; if (k === 'Outer wall') outer = true; }
      else if (/^; ?(CHANGE_LAYER|LAYER_CHANGE)/.test(l)) { flush(); kind = ''; layers.push(cur = { z: 0, h: 0.2, polys: [] }); }
      else if (cur && (m = /^; ?(?:Z_HEIGHT|Z): ?([\d.]+)/.exec(l))) cur.z = +m[1];
      else if (cur && (m = /^; ?(?:LAYER_HEIGHT|HEIGHT): ?([\d.]+)/.exec(l))) cur.h = +m[1];
      else if ((m = /^; total layer number: (\d+)/.exec(l))) { if (want && +m[1] !== want) return null; }
      else if ((m = /^; printable_area = (.*)/.exec(l))) area = m[1].split(',').map(q => q.split('x').map(Number));
      else if ((m = /^; filament_colour = (.*)/.exec(l))) colours.push(...m[1].split(';').map(q => /^#[0-9a-f]{6}/i.test(q) ? q.slice(0, 7) : '#e8e8e4'));
      continue;
    }
    if (c === 84) { const t = parseInt(l.slice(1), 10); if (t >= 0 && t < 32 && t !== tool) { flush(); tool = t; } continue; }
    if (c === 77) { if (l.startsWith('M83')) rel = true; else if (l.startsWith('M82')) rel = false; continue; }
    if (c !== 71) continue; const g = parseInt(l.slice(1), 10); if (g === 92) { const i = l.indexOf('E'); if (i > 0) e = parseFloat(l.slice(i + 1)); continue; } if (g > 3) continue;
    let nx = x, ny = y, E = null, I = 0, J = 0; for (const w of l.split(' ')) { const v = w.charCodeAt(0); if (v === 59) break; if (v === 88) nx = +w.slice(1); else if (v === 89) ny = +w.slice(1); else if (v === 69) E = +w.slice(1); else if (v === 73) I = +w.slice(1); else if (v === 74) J = +w.slice(1); }
    const out = E !== null && (rel ? E > 0 : E > e); if (E !== null) e = E; const moved = nx !== x || ny !== y;
    if (out && (moved || g > 1) && cur && (WALL.has(kind) || TOP.has(kind))) {
      if (!line) { line = [x, y]; if (kind === 'Outer wall') outer = true; }
      if (g > 1) { // arc : autant de points qu'il en faut pour rester à 0,02 mm du vrai tracé
        const cx = x + I, cy = y + J, r = Math.hypot(I, J), a0 = Math.atan2(y - cy, x - cx); let da = Math.atan2(ny - cy, nx - cx) - a0; if (g === 3 && da <= 1e-9) da += 2 * Math.PI; if (g === 2 && da >= -1e-9) da -= 2 * Math.PI;
        const n = Math.max(1, Math.ceil(Math.abs(da) / (2 * Math.acos(Math.max(0, 1 - 0.02 / Math.max(r, 0.03)))))); for (let i = 1; i < n; i++) line.push(cx + r * Math.cos(a0 + da * i / n), cy + r * Math.sin(a0 + da * i / n));
      }
      line.push(nx, ny);
    } else if (moved) flush();
    x = nx; y = ny;
  }
  flush(); return { layers, colours, area };
}

function build({ layers, colours, area }) {
  const cx = area ? (Math.min(...area.map(a => a[0])) + Math.max(...area.map(a => a[0]))) / 2 : 128, cy = area ? (Math.min(...area.map(a => a[1])) + Math.max(...area.map(a => a[1]))) / 2 : 128;
  // trop de points : on réunit des couches voisines, puis on simplifie les tracés
  let k = 1, tol = 0.02; const count = () => { let n = 0; for (let i = 0; i < layers.length; i++) if (i % k === k - 1 || i === layers.length - 1) for (const q of layers[i].polys) if (!q.top) n += q.p.length / 2; return n; };
  const h0 = layers.length ? layers[layers.length >> 1].h : 0.2; for (let i = 0; i < 24 && count() > BUDGET; i++) if (k * h0 < 0.5 || tol > 0.4) k++; else { tol *= 1.7; for (const l of layers) for (const q of l.polys) if (!q.top) q.p = thin(q.p, tol); }
  let rows = 0; const long = []; for (const l of layers) for (const q of l.polys) if (q.top) { rows += q.p.length / 2 - 1; long.push(Math.hypot(q.p[0] - q.p.at(-2), q.p[1] - q.p.at(-1))); } const least = rows > ROWS ? long.sort((a, b) => b - a)[Math.floor(long.length * ROWS / rows)] : 0, wide = rows > ROWS ? Math.min(3, rows / ROWS) : 1; // dessus trop fins : les lignes les plus courtes sautent, les autres s'élargissent
  const pos = [], nor = [], tool = [], idx = [], ends = new Uint32Array(layers.length), loops = [], tops = new Float32Array(layers.length); let base = 0, prev = 0, high = 0;
  const vert = (a, b, c, n, t) => { pos.push(a, b, c); nor.push(...n); tool.push(t); return pos.length / 3 - 1; }, quad = (a, b, c, d) => idx.push(a, b, c, b, d, c), flat = (a, b, c, d) => { const x = i => pos[3 * i], z = i => pos[3 * i + 2]; if ((z(b) - z(a)) * (x(c) - x(a)) - (x(b) - x(a)) * (z(c) - z(a)) > 0) quad(a, b, c, d); else quad(b, a, d, c); }; // à plat : toujours face au ciel, sinon la lumière vient d'en dessous
  layers.forEach((l, i) => {
    const last = i % k === k - 1 || i === layers.length - 1; if (i % k === 0) base = l.z - l.h; const y1 = l.z * MM, y0 = Math.min(base, l.z - l.h) * MM, X = v => (v - cx) * MM, Z = v => (cy - v) * MM; tops[i] = high = l.z * MM;
    for (const q of l.polys) if (q.top) for (let j = 0; j + 3 < q.p.length; j += 2) { // dessus : une bande à plat par ligne
      const [a, b, c, d] = q.p.slice(j, j + 4), L = Math.hypot(c - a, d - b); if (L < least || L < 1e-6) continue; const w = 0.24 * wide, u = -(d - b) / L * w, v = (c - a) / L * w, n = [0, 1, 0];
      flat(vert(X(a - u), y1, Z(b - v), n, q.tool), vert(X(a + u), y1, Z(b + v), n, q.tool), vert(X(c - u), y1, Z(d - v), n, q.tool), vert(X(c + u), y1, Z(d + v), n, q.tool));
    }
    if (last) {
      const walls = l.polys.filter(q => !q.top && q.p.length > 2), rings = walls.filter(q => q.closed && q.p.length >= 6), boxes = rings.map(q => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let j = 0; j < q.p.length; j += 2) { a = Math.min(a, q.p[j]); b = Math.max(b, q.p[j]); c = Math.min(c, q.p[j + 1]); d = Math.max(d, q.p[j + 1]); } return [a, b, c, d]; });
      rings.forEach((q, a) => { const [x, y] = q.p; q.depth = 0; rings.forEach((o, b) => { const m = boxes[b]; if (a !== b && x > m[0] && x < m[1] && y > m[2] && y < m[3] && cross(o.p, x, y)) q.depth++; }); });
      for (const q of walls) {
        const p = q.p, n = p.length / 2; let area = 0; if (q.closed) for (let j = 0, o = n - 1; j < n; o = j++) area += p[2 * o] * p[2 * j + 1] - p[2 * j] * p[2 * o + 1];
        const side = q.closed ? (area > 0 ? 1 : -1) * (q.depth % 2 ? -1 : 1) : 0, seg = []; // côté de la matière, à gauche du tracé si positif
        const m = q.closed ? n : n - 1; for (let j = 0; j < m; j++) { const o = (j + 1) % n, u = p[2 * o] - p[2 * j], v = p[2 * o + 1] - p[2 * j + 1], L = Math.hypot(u, v) || 1; seg.push([u / L, v / L]); }
        for (let j = 0; j < m; j++) { // paroi, puis bande à plat vers l'intérieur : sans elle on verrait dans la pièce entre deux couches décalées
          const o = (j + 1) % n, s = seg[j], at = (i, t) => { let u = s[0], v = s[1]; if (t && t[0] * u + t[1] * v > 0.75) { u += t[0]; v += t[1]; const L = Math.hypot(u, v); u /= L; v /= L; } const nn = [v, 0, u], a = X(p[2 * i]), b = Z(p[2 * i + 1]); return [vert(a, y0, b, nn, q.tool), vert(a, y1, b, nn, q.tool), a, b, u, v]; };
          const A = at(j, seg[(j || (q.closed ? m : 1e9)) - 1]), B = at(o, seg[j + 1] || (q.closed ? seg[0] : null)); if (s[0] || s[1]) quad(A[0], B[0], A[1], B[1]);
          if (side) { const up = [0, 1, 0], w = 0.8 * MM * side, f = c => [vert(c[2], y1, c[3], up, q.tool), vert(c[2] - c[5] * w, y1, c[3] - c[4] * w, up, q.tool)], [a, b] = f(A), [c, d] = f(B); flat(a, b, c, d); }
        }
      }
      loops[i] = rings.map(q => ({ p: Float32Array.from(q.p, (v, j) => j % 2 ? Z(v) : X(v)), tool: q.tool, hole: q.depth % 2 === 1, depth: q.depth }));
    }
    ends[i] = idx.length;
  });
  for (let i = layers.length - 1, l = []; i >= 0; i--) loops[i] = l = loops[i] || l; // couche réunie à la suivante : même contour
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), tool: new Uint8Array(tool), idx: new Uint32Array(idx), ends, tops, loops, colours, height: high, merged: k, tol };
}

export async function decode(buf, want) {
  for (const f of entries(buf).filter(f => /plate_\d+\.gcode$/.test(f.name))) { const r = await read(buf, f, want); if (r?.layers.length) return build(r); }
  return null;
}
if (typeof WorkerGlobalScope !== 'undefined') onmessage = async ({ data }) => { let r = null, error = ''; try { r = await decode(data.buf, data.layers); } catch (e) { error = String(e?.message || e); } postMessage({ r, error }, r ? [r.pos.buffer, r.nor.buffer, r.tool.buffer, r.idx.buffer] : []); };
