// Aménagement : quels meubles, quelles imprimantes, où. Aucun dessin ici, seulement les places. 1 unité = 100 mm.
import { PRINTERS } from './printers.js';
import { AMS_TYPES } from './ams.js';
import { MODELS } from './pieces.js';
import { PATH, address } from './ecrans.js';
import { cleanCams } from './cameras.js';
import { LAYOUT } from './data.js';
import { TYPES, sizeOf, flatTop } from './racks.js';
import { GEAR } from './gear.js';
import { cleanLed, newLed } from './lumieres.js';
import { tl } from './i18n.js';

export const FURNITURE = { etabli: { name: tl('Établi'), w: 19 }, table: { name: tl('Table'), w: 11 } };
export const MAX = { furniture: 6, printers: 6, racks: 10, gear: 24 };
const FIRST_X = 10.45, GAP = 1.2, box = a => AMS_TYPES[a]?.kind === 'caisse';

// Emprise d'une imprimante avec ses AMS, origine au centre de l'imprimante. Un AMS se pose sur l'imprimante, à côté, ou sur une étagère au-dessus.
export const holder = printer => { const p = PRINTERS[printer]; return p.open ? { x: p.mono ? p.W * 0.36 - 0.4 : p.W * 0.16, y: p.H + 1.28, z: -p.D * 0.17 } : { x: p.W / 2 + 0.55, y: 0.14 + p.H - 1.05, z: 0 }; }; // axe de la bobine externe
export const fixed = p => AMS_TYPES[p.ams[0]]?.kind === 'fixe'; // bobines accrochées à la machine : ni étagère, ni bobine externe
export function footprint(m) {
  const out = base(m); out.h = Math.max(out.h, 0.14 + PRINTERS[m.printer].H + (PRINTERS[m.printer].rise || 0)); if (!m.ext) return out;
  const p = PRINTERS[m.printer], e = holder(m.printer); if (p.open) out.h = Math.max(out.h, e.y + 1); else out.x1 = Math.max(out.x1, p.W / 2 + 1.1);
  return out;
}
function base({ printer, ams, mount, ext }) {
  const p = PRINTERS[printer], top = 0.14 + p.H, shelf = mount === 'etagere' && ams.length > 0 && ams.every(box), out = { ams: [], shelf: null, x0: -p.W / 2, x1: p.W / 2, h: top };
  if (shelf) {
    const y = p.open ? p.H + (ext ? 2.5 : 1.4) : top + 0.75, w = ams.reduce((s, a) => s + AMS_TYPES[a].W + 0.2, -0.2); let x = -w / 2;
    ams.forEach(a => { const t = AMS_TYPES[a]; out.ams.push({ x: x + t.W / 2, y: y + 0.06, z: p.D / 2 - 1.2, on: 'etagere' }); x += t.W + 0.2; out.h = Math.max(out.h, y + 0.06 + t.H); });
    out.shelf = { w: Math.max(w + 0.3, p.W), y }; out.x0 = Math.min(out.x0, -out.shelf.w / 2); out.x1 = -out.x0; return out;
  }
  if (fixed({ ams })) { const f = AMS_TYPES[ams[0]], l = f.left ?? f.W / 2; return { ...out, ams: [{ x: 0, y: 0, z: 0, on: 'fixe' }], x0: -l, x1: f.W - l, h: p.H + f.H }; }
  ams.forEach((a, i) => {
    const t = AMS_TYPES[a];
    if (p.open) { const x = out.x0 - 0.35 - t.W / 2; out.ams.push({ x, y: 0, z: -0.1, on: 'cote' }); out.x0 = x - t.W / 2; }
    else if (!i && !p.cote) { out.ams.push({ on: 'dessus' }); out.h = top + (p.tools ? -0.3 : 0.06) + t.H; out.x0 = Math.min(out.x0, -t.W / 2); out.x1 = Math.max(out.x1, t.W / 2); }
    else { const x = out.x1 + 0.25 + t.W / 2; out.ams.push({ x, y: 0, z: t.D / 2 - p.D / 2, on: 'cote' }); out.x1 = x + t.W / 2; }
  });
  return out;
}

// Volumes d'une imprimante, origine à son centre : [x0, x1, z0, z1, bas, haut]. Ce qui est assez bas se glisse sous la bobine externe ou sous l'étagère.
export function solids(p, foot) {
  const t = PRINTERS[p.printer], d = Math.max(t.D / 2, t.open ? t.bed : 0), hw = t.W / 2, e = holder(p.printer), out = [[-hw, hw, -d, d, 0, Math.max(foot.h, 0.14 + t.H + (t.rise || 0))]]; // rise : tête et câbles au-dessus du portique
  if (fixed(p)) { out[0][5] = 0.14 + t.H + (t.rise || 0); out.push(...AMS_TYPES[p.ams[0]].vol); return out; }
  foot.ams.forEach((a, i) => { const q = AMS_TYPES[p.ams[i]]; if (a.on === 'cote') out.push([Math.min(a.x - q.W / 2, hw), Math.max(a.x + q.W / 2, -hw), a.z - q.D / 2, a.z + q.D / 2, 0, q.H]); });
  if (foot.shelf) out.push([-foot.shelf.w / 2, foot.shelf.w / 2, -t.D / 2 - 0.72, t.D / 2 + 0.33, foot.shelf.y - 1, foot.h]);
  if (p.ext && !t.open) out.push([hw, hw + 1.1, -t.D / 2, 1, e.y - 1.02, e.y + 1]);
  return out;
}
export const spun = (r, turn) => { const a = (turn || 0) * Math.PI / 180, p = [[r[0], r[2]], [r[0], r[3]], [r[1], r[2]], [r[1], r[3]]].map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]); return [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1])), ...r.slice(4)]; }; // rectangle qui contient r tourné
export const boxOf = r => { const s = sizeOf(r); return r.type !== 'mural' && r.turn % 180 ? [s[2], s[1], s[0]] : s; }; // un rangement tourne par quarts de tour

// Une place voulue (x, y, z) est gardée dans l'aménagement dès qu'elle est calculée ou choisie à la souris :
// imprimante, rangement ou appareil posé : x depuis le milieu du meuble, z vers l'avant ; meuble ou rangement au sol : x le long du mur ; 'mur' : x et y.
export const DESK = 7.5;
export const site = { world: 'classique' }; // l'univers affiché : son décor occupe des places
export const BOARD_Y = 11.7, hasBoard = w => !!DECOR[w].board; // hauteur d'origine du panneau d'outils ; il existe dans cet univers
const VIOLET = { ...newLed(), color: '#9a4dff' }; export const ledOf = f => f.led || (site.world === 'maker' && f.id === 'principal' ? VIOLET : null); // bandeau sous un plateau, ou rien
const SHELF = s => [17.6 + s, 25 + s, 10.8, 15.2], BOARD = [-9.2, 9.2, -3.5, 3.6]; // étagère de droite, panneau d'outils autour de son centre
const DECOR = { classique: { wall: s => [SHELF(s)] }, maker: { board: true, wall: s => [SHELF(s)] }, garage: { board: true, wall: s => [[18.9 + s, 45 + s, 0, 21.7], [-12.9, -10.7, 12.1, 14.3]], desk: [[-9.5, -7.3, 1, 3.2]] } }; // garage : porte, horloge, étau
const BLUE = { type: 'led', on: 'mur', only: 'maker', x: 0, y: 17.2, w: 17, led: newLed() };
export const below = (l, r) => l.racks.find(o => o.id === r.on); // rangement sur lequel r est empilé
export function stations(l) {
  const ids = [...l.furniture.slice(1).map(f => f.id), ...l.racks.filter(r => r.on === 'sol').map(r => r.id)], known = (l.order || []).filter(id => ids.includes(id)); return [...new Set([...known, ...ids])];
}
export const rehome = (o, on) => { o.on = on; delete o.x; delete o.y; delete o.z; return o; }; // change de support : sa place y sera recalculée
// Alignement sans chevauchement, au plus près des centres voulus ; l'élément tenu ne bouge pas, les autres s'écartent (régression isotone)
function line(items, lo, hi, gap) {
  items.sort((a, b) => a.want - b.want); let off = 0; const runs = [];
  for (const it of items) {
    it.off = off + it.w / 2; off += it.w + gap; let r = { k: it.hold ? 1e6 : 1, t: it.want - it.off, n: [it] };
    while (runs.length && runs.at(-1).t > r.t) { const p = runs.pop(); r = { k: p.k + r.k, t: (p.t * p.k + r.t * r.k) / (p.k + r.k), n: [...p.n, ...r.n] }; } runs.push(r);
  }
  const max = hi - (off - gap); if (max < lo - EPS) return false;
  for (const r of runs) for (const it of r.n) it.at = Math.max(lo, Math.min(max, r.t)) + it.off; return true;
}
// Pose imprimantes et rangements sur un meuble : it = { o, w, x0, x1, z0, z1 (débords), z (profondeur d'origine) } reçoit it.X et it.Z
function seat(f, items, first, shy, blocked) {
  const lo = f.x - f.w / 2 + 0.1, hi = f.x + f.w / 2 - 0.1;
  if (items.every(it => it.o.x === undefined)) { // rangement automatique : le milieu de l'établi principal reste aux appareils, avec une zone de chaque côté
    const zones = (f.main ? [[-9.4, -1.4], [1.3, 9.4]] : [[lo + 0.2, hi - 0.2]]).map(([a, b]) => ({ a, b, items: [], used: 0 }));
    if (items.every(it => { const z = (it.rack && f.main ? [...zones].reverse() : zones).find(z => z.used + it.w + 0.5 * z.items.length <= z.b - z.a + 1e-6); if (!z) return false; z.items.push(it); z.used += it.w; return true; })) {
      for (const z of zones) { const free = z.b - z.a - z.used, gap = f.main ? Math.max(0.5, free / (z.items.length + 1)) : 0.5; let u = f.main ? z.a + (free - gap * (z.items.length - 1)) / 2 : z.a; for (const it of z.items) { it.X = u - it.x0; it.Z = it.z; u += it.w + gap; } } // ailleurs, tout se serre à gauche pour laisser la table libre
      return true;
    }
  }
  const area = it => it.w * (it.z1 - it.z0), held = it => it.o.id === first ? 0 : 1, known = it => it.o.x === undefined ? 1 : 0;
  for (const sort of [(a, b) => held(a) - held(b) || known(a) - known(b), (a, b) => held(a) - held(b) || area(b) - area(a)]) { // chacun au plus près de sa place ; sinon les plus grands d'abord
    const busy = [...blocked];
    if ([...items].sort(sort).every(it => {
      const want = [f.x + (it.o.x ?? 0), it.o.z ?? it.z], size = [it.x0, it.x1, it.z0, it.z1], zone = [lo, hi, Math.min(-3.25, it.z + it.z0), it.fixed ? it.z + it.z1 : Math.max(3.3, it.z + it.z1)];
      const at = (it.o.x === undefined && nearest(want, zone, size, [...busy, ...shy], 0.2, it.parts)) || nearest(want, zone, size, busy, 0.2, it.parts); if (!at) return false;
      [it.X, it.Z] = at; busy.push(...it.parts.map(r => shell(shifted(r, it.X, it.Z), 0.05))); return true;
    })) return true;
  }
  items.forEach(it => { it.mid = (it.x0 + it.x1) / 2; it.want = f.x + (it.o.x ?? 0) + it.mid; it.hold = it.o.id === first; }); // en dernier recours, tout le monde en rang contre le mur
  if (!line(items, lo, hi, 0.1)) return false; items.forEach(it => { it.X = it.at - it.mid; it.Z = it.z; }); return true;
}
// Places libres d'un meuble, sur trois rangées : piles de trois, et duos dont la seconde bobine s'appuie de travers sur la première
const EPS = 0.005, PILE = 2.15, DUO = 3.75, ROWS = [1.85, -0.45, -2.75];
function freeSpots(f, busy) {
  const out = [];
  ROWS.forEach((z, row) => {
    const walls = busy.filter(o => o[2] < z + 1.05 && o[3] > z - 1.05).sort((a, b) => a[0] - b[0]), end = f.x + f.w / 2 - 0.05; let a = f.x - f.w / 2 + 0.05;
    for (const [x0, x1] of [...walls, [end, end]]) {
      const items = []; let room = Math.min(x0, end) - a, duo = row % 2 === 0;
      while (room >= PILE) { const d = duo && room >= DUO; items.push(d); room -= d ? DUO : PILE; duo = !duo; }
      const gap = Math.min(0.5, room / (items.length + 1)); let x = a + (room - gap * (items.length - 1)) / 2;
      items.forEach((d, i) => { const dir = (i + row) % 4 < 2 ? 1 : -1; out.push(d ? { x: dir > 0 ? x + 1.05 : x + DUO - 1.05, z, lean: dir } : { x: x + PILE / 2, z, lean: 0 }); x += (d ? DUO : PILE) + gap; });
      a = Math.max(a, x1);
    }
  });
  return out.map((s, i) => ({ ...s, on: f.id, id: `table:${f.id}:${i}`, label: s.lean ? tl`${f.name}, duo ${i + 1}` : tl`${f.name}, pile ${i + 1}` }));
}
// Appareils : la place libre la plus proche de celle voulue. onDesk : emprise tournée ; null si rien n'est libre.
const turned = (t, o) => spun([...(typeof t.rect === 'function' ? t.rect(o) : t.rect), 0, t.h ?? Infinity].map(v => v * (o.k || 1)), o.turn);
function nearest(want, area, size, busy, step, parts = [size]) { // area et busy : [x0, x1, y0, y1, bas, haut] ; size : débord autour du centre ; parts : ses volumes, s'il en a plusieurs
  const ok = (x, y) => x + size[0] >= area[0] - EPS && x + size[1] <= area[1] + EPS && y + size[2] >= area[2] - EPS && y + size[3] <= area[3] + EPS && !busy.some(o => parts.some(p => x + p[0] < o[1] - EPS && x + p[1] > o[0] + EPS && y + p[2] < o[3] - EPS && y + p[3] > o[2] + EPS && (p[4] || 0) < (o[5] ?? Infinity) && (p[5] ?? Infinity) > (o[4] || 0)));
  const x0 = area[0] - size[0], x1 = area[1] - size[1], y0 = area[2] - size[2], y1 = area[3] - size[3]; if (x1 < x0 - EPS || y1 < y0 - EPS) return null;
  const cx = Math.max(x0, Math.min(x1, want[0])), cy = Math.max(y0, Math.min(y1, want[1])); if (ok(cx, cy)) return [cx, cy];
  let best = null, d = Infinity; const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = Math.min(x1, x0 + i * step), y = Math.min(y1, y0 + j * step), q = (x - cx) ** 2 + (y - cy) ** 2; if (q < d && ok(x, y)) { d = q; best = [x, y]; } }
  return best;
}
const ahead = (list, id) => [...(list || [])].sort((a, b) => (b.id === id) - (a.id === id)); // l'objet tenu choisit sa place en premier
const shell = (r, m) => [r[0] - m, r[1] + m, r[2] - m, r[3] + m, ...r.slice(4)], shifted = (r, x, z) => [r[0] + x, r[1] + x, r[2] + z, r[3] + z, ...r.slice(4)], EDGE = [-3.95, 3.05]; // profondeur utile d'un plateau
function place(l, f, busy, gear, first) { // sur le meuble f ; le câble part vers l'arrière là où rien ne gêne
  for (const o of ahead(l.gear, first)) if (o.on === f.id && !GEAR[o.type].wall) {
    const size = turned(GEAR[o.type], o), at = nearest([f.x + o.x, o.z], [f.x - f.w / 2 + 0.05, f.x + f.w / 2 - 0.05, ...EDGE], size, busy, 0.2); if (!at) continue;
    const r = shifted(size, ...at); gear.push({ ...o, x: at[0], z: at[1], rect: r, rel: at[0] - f.x }); busy.push(shell(r, 0.04));
  }
  for (const g of gear) if (g.on === f.id) { const back = g.rect[2] - 0.12; for (let i = 0; i < 60 && g.lane === undefined; i++) { const x = g.x + Math.ceil(i / 2) * 0.12 * (i % 2 ? 1 : -1), a = Math.min(x, g.x) - 0.06, b = Math.max(x, g.x) + 0.06; if (x > f.x - f.w / 2 + 0.3 && x < f.x + f.w / 2 - 0.3 && !busy.some(o => !(o[4] > 0.3) && (o[0] < x + 0.06 && o[1] > x - 0.06 && o[2] < back && o[3] > -3.7 || o[0] < b && o[1] > a && o[2] < back + 0.05 && o[3] > back - 0.05))) g.lane = x; } }
}
// Places de tout l'atelier, ou { error } si ça ne tient pas. first : l'objet que l'utilisateur tient ; il garde sa place, les autres s'écartent.
export function plan(l, first) {
  const furniture = [], printers = [], racks = [], gear = [], err = error => ({ error }), nameOf = id => id === 'principal' ? tl('l’établi principal') : tl('ce meuble'), decor = DECOR[site.world];
  const put = (r, x, y, z) => { const q = { ...r, x, y, z, size: boxOf(r) }; racks.push(q); return q; };
  const pile = q => { // ce qui est empilé sur q, et la hauteur atteinte
    const up = l.racks.filter(r => r.on === q.id); if (!up.length) { q.loaded = (l.gear || []).some(o => o.on === q.id) || undefined; return q.y + q.size[1]; } if (up.length > 1) throw tl('Un seul rangement peut être posé sur un autre');
    q.loaded = true; const no = cannotStack(up[0], q); if (no) throw no;
    return pile(put(up[0], q.x, q.y + q.size[1], q.z));
  };
  const spread = r => l.racks.filter(q => q.on === r.id).map(spread).reduce((a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), a[2] + b[2]], [boxOf(r)[0], boxOf(r)[2], (l.gear || []).some(o => o.on === r.id) ? Infinity : boxOf(r)[1]]); // largeur, profondeur et hauteur de toute la pile : le rangement du dessus peut dépasser
  const wall = (id, cx, top, min) => { let y = Math.max(min, top + 1.6); l.racks.filter(r => r.on === id && r.type === 'mural').forEach(r => { // au-dessus du meuble, décalé si un voisin gêne
    const [w, h] = sizeOf(r), busy = [...racks.map(q => [q.x - q.size[0] / 2, q.x + q.size[0] / 2, q.y, q.y + q.size[1]]), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, DESK, DESK + p.foot.h])];
    const at = nearest([cx, y], [Math.min(-13, cx - w / 2 - 0.2), cx + w / 2 + 40, 8, Math.max(27.5, y + h)], [-w / 2 - 0.2, w / 2 + 0.2, 0, h], busy, 0.25); if (!at) throw tl`Pas assez de place au mur pour ${r.name}`;
    put(r, at[0], at[1], -2.55); y = at[1] + h + 1.6; }); };
  try {
    for (const r of l.racks) { const seen = new Set(); let o = r; while (o) { if (seen.has(o.id)) throw tl('Ces rangements se portent l’un l’autre'); seen.add(o.id); o = below(l, o); } if (r.type === 'mural' && below(l, r)) throw tl('Un rack mural s’accroche au mur'); if (r.type !== 'mural' && r.on === 'mur') throw tl('Seul un rack mural s’accroche au mur'); }
    // Le long du mur : l'établi principal, puis meubles et rangements au sol. Un petit rangement peut aussi aller à gauche de l'établi.
    const posts = stations(l).map(id => { const f = l.furniture.find(o => o.id === id), r = f ? null : l.racks.find(o => o.id === id); return { id, f, r, w: f ? FURNITURE[f.type].w : spread(r)[0], want: (f || r).x, hold: id === first }; });
    const free = posts.some(p => p.want !== undefined), left = []; let x = FIRST_X;
    if (free) for (const p of [...posts].sort((a, b) => b.hold - a.hold)) if (p.r && p.want < -9.5 && left.reduce((s, q) => s + q.w + 0.3, p.w) <= 3.9) left.push(p);
    const right = posts.filter(p => !left.includes(p)), known = right.filter(p => p.want !== undefined).sort((a, b) => a.want - b.want);
    for (const p of right) if (p.want === undefined) { if (free) { x = FIRST_X; for (const q of known) { if (q.want - q.w / 2 - x >= p.w + GAP) break; x = Math.max(x, q.want + q.w / 2 + GAP); } } p.want = x + p.w / 2; x += p.w + GAP; known.push(p); known.sort((a, b) => a.want - b.want); } // un nouveau venu prend le premier trou assez large
    line(left, -13.7, -9.8, 0.3); if (!line(right, free ? 9.7 : FIRST_X, 110, free ? 0.3 : GAP)) throw tl('Plus de place le long du mur');
    x = Math.max(FIRST_X, ...right.map(p => p.at + p.w / 2 + GAP)); const spots = [], count = {}, above = [];
    for (const p of posts) if (p.r) { if (p.r.type === 'mural') put(p.r, p.at, 9, -2.55); else { const d = boxOf(p.r)[2]; if (p.r.turn % 180 && d > 8) throw tl`${p.r.name} est trop long pour être tourné`; pile(put(p.r, p.at, 0, -3.85 + d / 2)); } }
    for (const f of l.furniture) {
      const id = f.id, main = id === 'principal', w = FURNITURE[f.type].w, cx = main ? 0 : posts.find(p => p.id === id).at, it = { ...f, x: cx, w, main, name: main ? tl('Établi principal') : `${FURNITURE[f.type].name} ${count[f.type] = (count[f.type] || 0) + 1}` }; furniture.push(it);
      const items = [...l.printers.filter(p => p.on === id).map(p => { const f0 = footprint(p), turn = f0.shelf ? 0 : p.turn || 0, parts = solids(p, f0).map(r => spun(r, turn)), side = (i, f) => f(...parts.map(r => r[i])), x0 = side(0, Math.min), x1 = side(1, Math.max), z0 = side(2, Math.min), z1 = side(3, Math.max), z = turn ? -3.25 - z0 : -3.25 + PRINTERS[p.printer].D / 2;
          if (turn && z + z1 > 3.5) throw tl`${PRINTERS[p.printer].name} ne tient pas dans ce sens`; return { o: { ...p, turn }, foot: { ...f0, x0, x1 }, parts, fixed: !!f0.shelf, w: x1 - x0, x0, x1, z0, z1, z }; }),
        ...l.racks.filter(r => r.on === id && r.type !== 'mural').map(r => { const [w, , d] = boxOf(r); if (d > 6.4 || w > FURNITURE[f.type].w - 0.2) throw tl`${r.name} est trop grand pour ${nameOf(id)}`; const [W, D, H] = spread(r); return { o: r, rack: true, parts: [[-W / 2, W / 2, -D / 2, D / 2, 0, H]], w: W, x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, z: -2.9 + d / 2 }; })];
      const blocked = (main && decor.desk) || [], shy = (l.gear || []).filter(o => o.on === id && !GEAR[o.type].wall).map(o => { return shifted(turned(GEAR[o.type], o), cx + o.x, o.z); });
      if (!seat(it, items, first, shy, blocked)) throw tl`Pas assez de place sur ${nameOf(id)}`;
      let top = DESK; const busy = [...blocked], front = [];
      for (const q of items) {
        for (const r of q.parts.map(r => shell(shifted(r, q.X, q.Z), 0.05))) { busy.push(r); if (!(r[4] > 2.1)) front.push([r[0] - 0.05, r[1] + 0.05, -4.1, q.rack ? r[3] + 0.05 : 3.2]); } // aucune pile de bobines devant une imprimante ; dessous, s'il reste 21 cm
        if (q.rack) top = Math.max(top, pile(put(q.o, q.X, DESK, q.Z))); else { printers.push({ ...q.o, foot: q.foot, x: q.X, z: q.Z, z0: q.z }); top = Math.max(top, DESK + q.foot.h); }
      }
      const mine = gear.length; place(l, it, busy, gear, first); spots.push(...freeSpots(it, [...blocked, ...front, ...gear.slice(mine).map(g => shell(g.rect, 0.04))])); above.push([id, cx, top, main ? 17.9 : 15.5]);
    }
    for (const a of above) wall(...a); // une fois tous les voisins connus
    for (const o of ahead(l.gear, first)) if (GEAR[o.type].free && !l.furniture.some(f => f.id === o.on)) { // par terre devant les meubles, ou sur un rangement
      const q = racks.find(r => r.id === o.on), size = turned(GEAR[o.type], o), busy = [...gear.filter(g => g.on === o.on).map(g => g.rect), ...(q ? [] : racks.filter(r => r.y === 0 && r.type !== 'mural').map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.z - r.size[2] / 2, r.z + r.size[2] / 2]))]; if (q ? !flatTop(q.type) || racks.some(r => r.on === q.id) : o.on !== 'sol') continue;
      const [cx, cz, y] = q ? [q.x, q.z, q.y + q.size[1]] : [0, 0, 0], at = nearest([cx + o.x, cz + o.z], q ? [q.x - q.size[0] / 2, q.x + q.size[0] / 2, q.z - q.size[2] / 2, q.z + q.size[2] / 2] : [-13, Math.max(20, x), 3.6, 12], size, busy, 0.2);
      if (at) gear.push({ ...o, x: at[0], y, z: at[1], rect: shifted(size, ...at), rel: at[0] - cx, relz: at[1] - cz });
    }
    const seen = {}; printers.forEach(q => { const n = PRINTERS[q.printer].name; seen[n] = (seen[n] || 0) + 1; q.name = seen[n] > 1 ? tl`${n} n° ${seen[n]}` : n; });
    // Au mur : l'affiche TigerSquad, les racks accrochés librement, le nuancier
    const tops = [...racks.map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.y + r.size[1]]), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, DESK + p.foot.h])].filter(([a, b]) => a < 16.9 && b > 11.9).map(t => t[2]);
    const shift = Math.max(0, x - 18), sign = { id: 'sign', x: 14.4, y: Math.max(15.1, ...tops.map(t => t + 3.6)) }, S = [-2.5, 2.5, -3.3, 3.4]; // l'affiche remonte si quelque chose de haut passe devant
    const board = decor.board && !l.board?.out ? { x: 0, y: BOARD_Y } : null, side = r => [r.x - r.size[0] / 2 - 0.2, r.x + r.size[0] / 2 + 0.2, r.type === 'mural' ? r.y - 0.6 : 0, r.y + r.size[1] + 0.3];
    const flat = [...decor.wall(shift), ...racks.filter(r => r.type === 'mural').map(side)], front = [...racks.filter(r => r.type !== 'mural').map(side), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, 0, DESK + p.foot.h + 0.3])];
    const hang = (o, size) => { const thin = GEAR[o.type]?.thin, tools = o.id === 'board', far = GEAR[o.type]?.high || tools, at = nearest([o.x ?? 0, o.y ?? 20], [-13, 16 + Math.max(4, shift) + (far ? 24 : 0), thin ? 1.2 : 8, far ? 42 : 27.5], size, thin || tools ? flat : [...flat, ...front], 0.25); if (at) flat.push([at[0] + size[0], at[0] + size[1], at[1] + size[2], at[1] + size[3]]); return at; };
    if (!l.sign) flat.push([sign.x + S[0], sign.x + S[1], sign.y + S[2], sign.y + S[3]]);
    if (board && !l.board) flat.push([board.x + BOARD[0], board.x + BOARD[1], board.y + BOARD[2], board.y + BOARD[3]]);
    for (const o of ahead([...(l.sign ? [{ ...l.sign, id: 'sign' }] : []), ...(board && l.board ? [{ ...l.board, id: 'board' }] : []), ...l.racks.filter(r => r.on === 'mur'), ...(l.gear || []).filter(o => GEAR[o.type].wall && (!o.only || o.only === site.world))], first)) { // only : objet propre à un univers
      if (o.id === 'sign') { const at = hang(o, S); if (at) [sign.x, sign.y] = at; }
      else if (o.id === 'board') { const at = hang(o, BOARD); if (at) [board.x, board.y] = at; }
      else if (o.positions) { const [w, h] = sizeOf(o), at = hang(o, [-w / 2 - 0.2, w / 2 + 0.2, -0.6, h + 0.3]); if (!at) throw tl`Pas assez de place au mur pour ${o.name}`; put(o, at[0], at[1], -2.55); }
      else { const [w, h] = GEAR[o.type].size(o), at = hang(o, [-w / 2, w / 2, -h / 2, h / 2]); if (at) gear.push({ ...o, x: at[0], y: at[1], h }); }
    }
    if (racks.length < l.racks.length) throw tl('Un rangement n’est posé sur rien');
    return { furniture, printers, racks, gear, spots, shift, signX: sign.x, signY: sign.y, boardX: board?.x, boardY: board?.y };
  } catch (e) { if (typeof e === 'string') return err(e); throw e; }
}
// pourquoi r ne peut pas être empilé sur q, ou rien
export function cannotStack(r, q) { const s = boxOf(r), t = boxOf(q); return r.type === 'mural' ? tl('Un rack mural s’accroche au mur') : !flatTop(q.type) ? tl`On ne peut rien poser sur ${q.name}` : s[0] > t[0] + 0.7 || s[2] > t[2] + 0.7 ? tl`${r.name} est trop grand pour tenir sur ${q.name}` : ''; }
// garde dans l'aménagement les places calculées : rien ne bouge plus tout seul ensuite
const at3 = v => Math.round(v * 1000) / 1000;
export function bake(l, p, turns = 3) {
  const mid = id => p.furniture.find(f => f.id === id)?.x, keep = (o, c) => { delete o.x; delete o.y; delete o.z; for (const k in c) o[k] = at3(c[k]); };
  for (const f of l.furniture.slice(1)) keep(f, { x: mid(f.id) });
  for (const q of p.printers) keep(l.printers.find(o => o.id === q.id), { x: q.x - mid(q.on), z: q.z });
  for (const q of p.racks) { const o = l.racks.find(r => r.id === q.id); if (o.on === 'mur') keep(o, { x: q.x, y: q.y }); else if (o.on === 'sol') keep(o, { x: q.x }); else if (o.type !== 'mural' && mid(o.on) !== undefined) keep(o, { x: q.x - mid(o.on), z: q.z }); else keep(o, {}); }
  for (const q of p.gear) { const o = l.gear.find(g => g.id === q.id); if (o.on === 'mur') Object.assign(o, { x: at3(q.x), y: at3(q.y) }); else Object.assign(o, { x: at3(q.rel), z: at3(q.relz ?? q.z) }); }
  if (l.sign) l.sign = { x: at3(p.signX), y: at3(p.signY) }; if (l.board && p.boardX !== undefined) l.board = { x: at3(p.boardX), y: at3(p.boardY) };
  if (turns) { const q = plan(l); if (!q.error) bake(l, q, turns - 1); } // ce qui est gardé doit redonner la même chose au prochain chargement
  return l;
}
// oublie les places choisies : retour au rangement automatique
export function tidy(l) { for (const o of [...l.furniture, ...l.printers, ...l.racks]) { if (o.on === 'mur') o.on = 'principal'; delete o.x; delete o.y; delete o.z; delete o.turn; } delete l.sign; if (!l.board?.out) delete l.board; return l; }
// retire un meuble ou un rangement ; ce qui était dessus descend d'un cran
export function drop(l, id) {
  const r = l.racks.find(o => o.id === id), to = r ? r.on : 'sol'; l.racks = l.racks.filter(o => o.id !== id); l.racks.forEach(o => { if (o.on === id) rehome(o, to); });
  if (r) l.gear.forEach(o => { if (o.on === id) Object.assign(o, { on: 'sol', x: 0, z: 6 }); });
  l.furniture = l.furniture.filter(o => o.id !== id); l.printers = l.printers.filter(o => o.on !== id); l.gear = (l.gear || []).filter(o => o.on !== id);
}
export const fits = (type, r) => type === 'mural' ? r.depths === 1 : type === 'boite' ? r.levels === 1 : type === 'dome' ? r.levels === 1 && r.depths === 1 : true; // forme possible pour ces dimensions
// Racks TigerTag : dimensions et noms imposés, forme et place choisies ici
export function adopt(l, real) {
  const n = structuredClone(l), ids = {}, keep = n.racks.filter(r => r.mine), old = n.racks.filter(r => !r.mine);
  n.racks = real.map(t => {
    const o = old.find(r => r.id === t.id) || old.find(r => r.name.toLowerCase() === t.name.toLowerCase() && !real.some(q => q.id === r.id)), box = t.levels === 1 && t.depths <= 2, type = o && fits(o.type, t) ? o.type : t.levels === 1 && t.positions > 8 && t.depths === 1 ? 'mural' : box ? 'boite' : 'armoire';
    if (o) ids[o.id] = t.id; const q = { ...t, type, on: o ? o.on : type === 'mural' || box ? 'principal' : 'sol', tt: true }; for (const k of ['x', 'y', 'z', 'turn', 'dark']) if (o?.[k] !== undefined) q[k] = o[k]; return q;
  }).concat(keep);
  const known = new Set([...n.furniture, ...n.racks].map(o => o.id));
  n.racks.forEach(r => { r.on = ids[r.on] || r.on; if (r.on !== 'sol' && r.on !== 'mur' && !known.has(r.on)) rehome(r, 'sol'); }); n.gear?.forEach(o => { o.on = ids[o.on] || o.on; if (GEAR[o.type]?.free && o.on !== 'sol' && !known.has(o.on)) Object.assign(o, { on: 'sol', x: 0, z: 6 }); }); n.order = stations({ ...n, order: (n.order || []).map(id => ids[id] || id) });
  for (const r of n.racks) if (plan(n).error) rehome(r, 'sol'); // au pire, tout par terre
  return n;
}
export const canShelf = p => p.ams.length > 0 && p.ams.every(box);
export const second = p => box(p.ams[0]) ? PRINTERS[p.printer].ams.filter(box) : []; // AMS possibles en deuxième
export const newId = (list, k) => { let n = 1; while (list.some(o => o.id === k + n)) n++; return k + n; };

export const LAMPS = ['plafond', 'pc', 'sign']; // lumières sans objet dans l'aménagement : celles qui sont éteintes sont listées dans l.dark
export function valid(l) {
  if (!l.blue && Array.isArray(l.gear)) { l.blue = true; if (l.gear.length < MAX.gear) l.gear.push({ id: newId(l.gear, 'g'), ...BLUE }); } // aménagement d'avant les bandeaux réglables : le bleu du Bureau maker devient un objet
  if (l.dark !== undefined) l.dark = Array.isArray(l.dark) ? LAMPS.filter(k => l.dark.includes(k)) : [];
  if (l.board !== undefined && !l.board?.out && !(Number.isFinite(l.board?.x) && Number.isFinite(l.board?.y))) delete l.board;
  l.furniture?.forEach?.(f => { if (f.led !== undefined && !(f.led = cleanLed(f.led))) delete f.led; }); l.gear?.forEach?.(o => { if (o.type === 'led') { o.led = cleanLed(o.led) || newLed(); if (!(o.w >= 2 && o.w <= 40)) o.w = 10; } if (o.only !== undefined && !Object.hasOwn(DECOR, o.only)) delete o.only; });
  if (Array.isArray(l.gear)) l.gear = l.gear.filter(o => Object.hasOwn(GEAR, o.type)); // objet inconnu de cette version : retiré, le reste de l'aménagement est gardé
  l.gear?.forEach?.(o => { if (o.dash !== undefined && !PATH.test(o.dash)) delete o.dash; if (o.web !== undefined && (!o.web || address(o.web) !== o.web)) delete o.web; if (o.cams !== undefined && !(o.cams = cleanCams(o.cams))) delete o.cams; });
  if (Array.isArray(l.printers)) l.printers.forEach(p => { if (p.piece !== undefined && !Object.hasOwn(MODELS, p.piece)) delete p.piece; });
  const ids = l.furniture.map(f => f.id), num = o => ['x', 'y', 'z', 'turn'].every(k => o[k] === undefined || Number.isFinite(o[k]));
  if (![...l.furniture, ...l.printers, ...l.racks, ...(l.gear || [])].every(num) || !l.racks.every(r => !(r.turn % 90)) || (l.sign && !(Number.isFinite(l.sign.x) && Number.isFinite(l.sign.y))) || !l.gear?.every(o => o.k === undefined || (o.k >= 0.3 && o.k <= 5))) return false;
  return ids[0] === 'principal' && ids.length <= MAX.furniture && l.printers.length <= MAX.printers && new Set(ids).size === ids.length && new Set(l.printers.map(p => p.id)).size === l.printers.length
    && l.furniture.every(f => Object.hasOwn(FURNITURE, f.type)) && l.printers.every(p => ids.includes(p.on) && Object.hasOwn(PRINTERS, p.printer) && p.ams.length <= 2 && p.ams.every(a => PRINTERS[p.printer].ams.includes(a)) && [undefined, true, false].includes(p.ext) && [undefined, '', 'hs', 'ok'].includes(p.state) && (p.ams.length < 2 || p.ams.every(box))) && Array.isArray(l.racks) && l.racks.length <= MAX.racks + 20 && new Set([...ids, ...l.racks.map(r => r.id)]).size === ids.length + l.racks.length
    && Array.isArray(l.gear) && l.gear.length <= MAX.gear && l.gear.every(o => Object.hasOwn(GEAR, o.type) && (GEAR[o.type].wall ? o.on === 'mur' && Number.isFinite(o.y) : (ids.includes(o.on) || (GEAR[o.type].free && (o.on === 'sol' || l.racks.some(r => r.id === o.on)))) && Number.isFinite(o.z)) && Number.isFinite(o.x) && [o.color, o.color2].every(c => c === undefined || /^#[0-9a-f]{6}$/i.test(c)))
    && l.racks.every(r => Object.hasOwn(TYPES, r.type) && fits(r.type, r) && [r.levels, r.positions, r.depths].every(v => Number.isInteger(v) && v > 0 && v <= 40) && typeof r.name === 'string') && !plan(l).error;
}
// aménagement d'avant les appareils : ils arrivent là où il reste de la place
function equip(l) {
  l.gear = []; for (const o of LAYOUT.gear) if (!['benchy', 'cube', 'tapis', 'lampe', 'led'].includes(o.type)) for (const on of o.on === 'mur' ? ['mur'] : l.furniture.map(f => f.id)) { l.gear.push({ ...o, on }); if (plan(l).gear?.some(g => g.id === o.id)) break; l.gear.pop(); }
}
const read = key => { try { const l = JSON.parse(localStorage.getItem(key)); if (!l) return null; l.racks ??= structuredClone(LAYOUT.racks); if (!l.gear) equip(l); return valid(l) ? l : null; } catch { return null; } }; // illisible ou d'une version trop ancienne
const HA = 'amenagement-ha', DEMO = 'amenagement'; // celui de HA porte les racks TigerTag, il ne se mélange pas à la démo
// première ouverture dans Home Assistant : la pièce part des imprimantes et des AMS de l'utilisateur, jamais de ceux de la démo
const UNITS = { ams: 'ams1', ams2pro: 'ams2', amsht: 'ht', amslite: 'lite', ams3h: 'h3', ams3p: 'p3' };
export function starter(list) {
  let l = { ...structuredClone(LAYOUT), printers: [], racks: [], order: ['f1'] };
  for (const { model, ams } of list) {
    const key = Object.keys(PRINTERS).find(k => PRINTERS[k].name.toLowerCase().replace(/[^a-z0-9]/g, '') === model); if (!key || l.printers.length >= MAX.printers) continue; // modèle absent du catalogue
    const can = PRINTERS[key].ams, own = ams.map(a => can.includes(UNITS[a]) ? UNITS[a] : a === 'ams' && can.includes('ams2') ? 'ams2' : null), n = own.includes(null) ? own.indexOf(null) : own.length, f = newId(l.furniture, 'f');
    const tries = [2, 1, 0].filter(k => k <= n || !k).flatMap(k => [...l.furniture.map(o => o.id), f].map(on => { const t = structuredClone(l); if (on === f) t.furniture.push({ id: f, type: 'table' }); t.printers.push({ id: newId(l.printers, 'm'), on, printer: key, ams: own.slice(0, k), mount: 'cote', ext: true }); return t; }));
    l = tries.find(valid) || l;
  }
  return l;
}
export const load = (ha, list) => ha ? read(HA) || starter(list) : read(DEMO) || structuredClone(LAYOUT);
export const save = (l, ha) => localStorage.setItem(ha ? HA : DEMO, JSON.stringify(l));
