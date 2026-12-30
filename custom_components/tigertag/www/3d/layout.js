// Aménagement : quels meubles, quelles imprimantes, où. Aucun dessin ici, seulement les places. 1 unité = 100 mm.
import { PRINTERS } from './printers.js';
import { AMS_TYPES } from './ams.js';
import { MODELS } from './pieces.js';
import { PATH, address } from './ecrans.js';
import { cleanCams } from './cameras.js';
import { LAYOUT } from './data.js';
import { TYPES, sizeOf, flatTop, holds } from './racks.js';
import { GEAR, PADS } from './gear.js';
import { FIRST_DECOR } from './decors.js';
import { FONTS, cleanText } from './textes.js';
import { cleanLed, newLed } from './lumieres.js';
import { tl } from './i18n.js';

export const FURNITURE = { etabli: { name: tl('Établi'), w: 19 }, table: { name: tl('Table'), w: 11 }, basse: { name: tl('Table basse'), w: 5.5, h: 4.5, front: 1.55, c: '#c4161c' } }; // basse : IKEA LACK, 55 × 55 × 45 cm ; h : hauteur du plateau ; front : son bord avant
export const MAX = { furniture: 6, printers: 6, racks: 10, gear: 24, decor: 60 }; // le décor se compte à part
const FIRST_X = 10.45, GAP = 1.2, box = a => AMS_TYPES[a]?.kind === 'caisse';

// Emprise d'une imprimante avec ses AMS, origine au centre de l'imprimante. Un AMS se pose sur l'imprimante, à côté, ou sur une étagère au-dessus.
export const holder = printer => { const p = PRINTERS[printer]; if (p.spool) return { x: p.spool[0], y: p.spool[1], z: p.spool[2] }; return p.open ? { x: p.mono ? p.W * 0.36 - 0.4 : p.W * 0.16, y: p.H + 1.28, z: -p.D * 0.17 } : { x: p.W / 2 + 0.55, y: 0.14 + p.H - 1.05, z: 0 }; }; // axe de la bobine externe
export const fixed = p => AMS_TYPES[p.ams[0]]?.kind === 'fixe'; // bobines accrochées à la machine : ni étagère, ni bobine externe
export function footprint(m) {
  const out = base(m); out.h = Math.max(out.h, 0.14 + PRINTERS[m.printer].H + (PRINTERS[m.printer].rise || 0), m.pad ? PRINTERS[m.printer].H + 1.3 : 0); if (!m.ext) return out;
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
  const t = PRINTERS[p.printer], d = Math.max(t.D / 2, t.open && !t.delta ? t.bed : 0), hw = t.W / 2, e = holder(p.printer), out = [[-hw, hw, -d, d, 0, Math.max(foot.h, 0.14 + t.H + (t.rise || 0))]]; // rise : tête et câbles au-dessus du portique
  if (fixed(p)) { out[0][5] = 0.14 + t.H + (t.rise || 0); out.push(...AMS_TYPES[p.ams[0]].vol); return out; }
  foot.ams.forEach((a, i) => { const q = AMS_TYPES[p.ams[i]]; if (a.on === 'cote') out.push([Math.min(a.x - q.W / 2, hw), Math.max(a.x + q.W / 2, -hw), a.z - q.D / 2, a.z + q.D / 2, 0, q.H]); });
  if (foot.shelf) out.push([-foot.shelf.w / 2, foot.shelf.w / 2, -t.D / 2 - 0.72, t.D / 2 + 0.33, foot.shelf.y - 1, foot.h]);
  if (p.ext && !t.open) out.push([hw, hw + 1.1, -t.D / 2, 1, e.y - 1.02, e.y + 1]);
  return out;
}
const hull = parts => { const side = (i, f) => f(...parts.map(r => r[i])); return { x0: side(0, Math.min), x1: side(1, Math.max), z0: side(2, Math.min), z1: side(3, Math.max) }; };
function body(p) { // imprimante tournée, avec ses volumes et son encombrement
  const f = footprint(p), turn = f.shelf ? 0 : p.turn || 0, parts = solids(p, f).map(r => spun(r, turn)), h = hull(parts); return { o: { ...p, turn }, foot: { ...f, x0: h.x0, x1: h.x1 }, parts, ...h };
}
export const spun = (r, turn) => { const a = (turn || 0) * Math.PI / 180, p = [[r[0], r[2]], [r[0], r[3]], [r[1], r[2]], [r[1], r[3]]].map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]); return [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1])), ...r.slice(4)]; }; // rectangle qui contient r tourné
export const boxOf = r => { const s = sizeOf(r); return r.type !== 'mural' && r.turn % 180 ? [s[2], s[1], s[0]] : s; }; // un rangement tourne par quarts de tour

// Une place voulue (x, y, z) est gardée dans l'aménagement dès qu'elle est calculée ou choisie à la souris :
// imprimante, rangement ou appareil posé : x depuis le milieu du meuble, z vers l'avant ; meuble ou rangement au sol : x le long du mur ; 'mur' : x et y.
export const DESK = 7.5;
export const site = { world: 'classique' }; // l'univers affiché : son décor occupe des places
export const BOARD_Y = 11.7, hasBoard = w => !!DECOR[w].board; // hauteur d'origine du panneau d'outils ; il existe dans cet univers
const VIOLET = { ...newLed(), color: '#9a4dff' }; export const ledOf = f => FURNITURE[f.type]?.h ? null : f.led || (site.world === 'maker' && f.id === 'principal' ? VIOLET : null); // bandeau sous un plateau, ou rien
const BOARD = [-9.2, 9.2, -3.5, 3.6]; // panneau d'outils autour de son centre
// wall : mur pris par ce qui reste fixe (la porte du garage) ; under : dessous des meubles : hauteur du sol ou de la tablette, hauteur libre (rack : devant la traverse arrière), marge des pieds, dernier z, pied central des grands établis
const DECOR = { classique: { wall: () => [], under: { y: 0, h: 6.6, rack: 6.92, side: 0.9, z: 24 } }, maker: { board: true, wall: () => [], under: { y: 0, h: 6.6, rack: 6.92, side: 0.9, z: 24 } }, garage: { board: true, wall: s => [[18.9 + s, 45 + s, 0, 21.7]], under: { y: 1.75, h: 4.1, rack: 4.1, side: 1.25, z: 2.4, mid: true } } };
const LOW = { y: 0, h: 3.95, rack: 3.95, side: 0.55, z: 24 }, under = f => FURNITURE[f.type].h ? LOW : DECOR[site.world].under; // dessous d'un meuble
const BLUE = { type: 'led', on: 'mur', only: 'maker', x: 0, y: 17.2, w: 17, led: newLed() };
export const below = (l, r) => l.racks.find(o => o.id === r.on); // rangement sur lequel r est empilé
export const tuckedIn = o => String(o.on).startsWith('sous:') ? o.on.slice(5) : ''; // on = 'sous:f1' : rangement glissé sous le meuble f1
const between = (f, u = under(f)) => { const a = f.x - f.w / 2 + u.side, b = f.x + f.w / 2 - u.side; return u.mid && f.w > 12 ? [[a, f.x - 0.5], [f.x + 0.5, b]] : [[a, b]]; }; // place entre les pieds d'un meuble
export function stations(l, out = []) {
  const ids = [...l.furniture.filter(f => f.id !== 'principal').map(f => f.id), ...l.racks.filter(r => r.on === 'sol' || out.includes(r.id)).map(r => r.id)], known = (l.order || []).filter(id => ids.includes(id)); return [...new Set([...known, ...ids])];
}
// Mur gauche : side = true sur un meuble, un rangement au sol ou ce qui est accroché. Ses places se calculent dans son propre repère, celui du mur du fond (x le long du mur vers le coin, z vers la pièce), puis tournent d'un quart de tour ; loc garde la place dans ce repère.
const LEFT = -10, SIDE_LO = -55.5, BAY = { type: 'baie', on: 'mur', side: true, x: -16.8, y: 16.65 }; // milieu des meubles du mur gauche ; bout du mur côté pièce ; la baie d'origine
export const unswung = r => [-r[3], -r[2], r[0] - LEFT, r[1] - LEFT, ...r.slice(4)];
const swungRect = r => [r[2] + LEFT, r[3] + LEFT, -r[1], -r[0], ...r.slice(4)];
const swung = q => ({ ...q, x: q.z + LEFT, z: -q.x, turn: (q.turn || 0) + 90, loc: q, ...(q.rect && { rect: swungRect(q.rect) }), ...(q.rects && { rects: q.rects.map(swungRect) }), ...(q.size && { size: [q.size[2], q.size[1], q.size[0]] }) });
export function onSide(l, o, out = []) { // o est-il au mur gauche, ou porté par ce qui y est ?
  for (let k = 0; o && k < 60; k++) { if (out.includes(o.id)) return false; if (o.on === undefined || o.on === 'sol' || o.on === 'mur') return !!o.side; const id = tuckedIn(o) || o.on; o = [...l.furniture, ...l.racks, ...l.gear].find(q => q.id === id); } return false;
}
function half(l, out, left) { // la part de l'aménagement qui tient à un mur
  const here = o => onSide(l, o, out) === left, n = { ...l }; for (const k of ['furniture', 'printers', 'racks', 'gear']) n[k] = (l[k] || []).filter(here);
  if (!!l.sign?.side !== left) delete n.sign; if (!!l.board?.side !== left) delete n.board; return n;
}
// Objets posés sur un objet (carton) : leur support est son identifiant, leur place se compte depuis son centre
const climb = (l, o) => { const up = []; while (o && !up.includes(o)) { up.push(o); o = l.gear.find(g => g.id === o.on); } return up; }; // l'objet, puis tout ce qui le porte
export const present = (l, o) => climb(l, o).every(q => !q.only || q.only === site.world); // un objet suit son support dans l'univers où celui-ci existe
export const bears = (l, o, id) => climb(l, o).some(q => q.id === id); // o est-il id, ou posé dessus ?
export const titleOf = (l, o) => { const twin = l.gear.filter(q => q.type === o.type && present(l, q)).sort((a, b) => a.id.slice(1) - b.id.slice(1)); return twin.length > 1 ? `${GEAR[o.type].name} ${twin.indexOf(o) + 1}` : GEAR[o.type].name; };
function unhook(l) { // support disparu, ou objets qui se portent l'un l'autre : par terre
  const known = new Set(['sol', 'mur', ...l.furniture.map(f => f.id), ...l.racks.map(r => r.id)]);
  for (const o of l.gear) if (!known.has(o.on) && GEAR[o.type]?.free) { const b = l.gear.find(g => g.id === o.on); if (!b || !GEAR[b.type]?.top || bears(l, b, o.id)) Object.assign(o, { on: 'sol', x: 0, z: 6 }); }
}
export const rehome = (o, on) => { o.on = on; delete o.x; delete o.y; delete o.z; delete o.side; return o; }; // change de support : sa place y sera recalculée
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
function seat(f, items, first, shy) {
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
    const busy = [];
    if ([...items].sort(sort).every(it => {
      const want = [f.x + (it.o.x ?? 0), it.o.z ?? it.z], size = [it.x0, it.x1, it.z0, it.z1], zone = [lo, hi, Math.min(-3.25, it.z + it.z0), it.fixed ? it.z + it.z1 : Math.max(f.front + 0.1, it.z + it.z1)];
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
  (f.h < DESK ? [f.front - 1.1, -2.6] : ROWS).forEach((z, row) => {
    const walls = busy.filter(o => o[2] < z + 1.05 && o[3] > z - 1.05).sort((a, b) => a[0] - b[0]), end = f.x + f.w / 2 - 0.05; let a = f.x - f.w / 2 + 0.05;
    for (const [x0, x1] of [...walls, [end, end]]) {
      const items = []; let room = Math.min(x0, end) - a, duo = row % 2 === 0;
      while (room >= PILE) { const d = duo && room >= DUO; items.push(d); room -= d ? DUO : PILE; duo = !duo; }
      const gap = Math.min(0.5, room / (items.length + 1)); let x = a + (room - gap * (items.length - 1)) / 2;
      items.forEach((d, i) => { const dir = (i + row) % 4 < 2 ? 1 : -1; out.push(d ? { x: dir > 0 ? x + 1.05 : x + DUO - 1.05, z, lean: dir } : { x: x + PILE / 2, z, lean: 0 }); x += (d ? DUO : PILE) + gap; });
      a = Math.max(a, x1);
    }
  });
  return out.map((s, i) => ({ ...s, y: f.h, on: f.id, id: `table:${f.id}:${i}`, label: s.lean ? tl`${f.name}, duo ${i + 1}` : tl`${f.name}, pile ${i + 1}` }));
}
// Appareils : la place libre la plus proche de celle voulue. onDesk : emprise tournée ; null si rien n'est libre.
const turned = (t, o) => spun([...(typeof t.rect === 'function' ? t.rect(o) : t.rect), 0, t.h ?? Infinity].map(v => v * (o.k || 1)), o.turn);
const tall = (list, o) => (GEAR[o.type].h ?? Infinity) * (o.k || 1) + (GEAR[o.type].top ? Math.max(0, ...list.filter(q => q.on === o.id).map(q => tall(list, q))) : 0); // hauteur avec tout ce qui est posé dessus
const bulk = (list, o) => { const r = turned(GEAR[o.type], o); r[5] = tall(list, o); return r; }, own = (r, o) => [...r.slice(0, 5), r[4] + (GEAR[o.type].h ?? Infinity) * (o.k || 1)];
function nearest(want, area, size, busy, step, parts = [size]) { // area et busy : [x0, x1, y0, y1, bas, haut] ; size : débord autour du centre ; parts : ses volumes, s'il en a plusieurs
  const ok = (x, y) => x + size[0] >= area[0] - EPS && x + size[1] <= area[1] + EPS && y + size[2] >= area[2] - EPS && y + size[3] <= area[3] + EPS && !busy.some(o => parts.some(p => x + p[0] < o[1] - EPS && x + p[1] > o[0] + EPS && y + p[2] < o[3] - EPS && y + p[3] > o[2] + EPS && (p[4] || 0) < (o[5] ?? Infinity) && (p[5] ?? Infinity) > (o[4] || 0)));
  const x0 = area[0] - size[0], x1 = area[1] - size[1], y0 = area[2] - size[2], y1 = area[3] - size[3]; if (x1 < x0 - EPS || y1 < y0 - EPS) return null;
  const cx = Math.max(x0, Math.min(x1, want[0])), cy = Math.max(y0, Math.min(y1, want[1])); if (ok(cx, cy)) return [cx, cy];
  let best = null, d = Infinity; const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = Math.min(x1, x0 + i * step), y = Math.min(y1, y0 + j * step), q = (x - cx) ** 2 + (y - cy) ** 2; if (q < d && ok(x, y)) { d = q; best = [x, y]; } }
  return best;
}
// Par terre : dans la pièce, ou sous un meuble entre ses pieds. La place la plus proche de celle voulue : { at: [x, z], y, under }, ou null
function ground(o, size, furniture, busy, end, flats, desks) { // desks : meubles du mur gauche
  const area = [-13.7, end, -3.95, -SIDE_LO], want = [o.x, o.z]; if (GEAR[o.type].flat) { const at = nearest(want, area, size, [], 0.2); return at && { at, y: 0.125 * flats.filter(r => r[0] < at[0] + size[1] && r[1] > at[0] + size[0] && r[2] < at[1] + size[3] && r[3] > at[1] + size[2]).length }; } // un tapis se pose sur les autres
  const fit = list => list.filter(f => size[5] <= under(f).h);
  const gap = z => { const x = Math.max(z.area[0] - size[0], Math.min(z.area[1] - size[1], want[0])), y = Math.max(z.area[2] - size[2], Math.min(z.area[3] - size[3], want[1])); return Math.hypot(x - want[0], y - want[1]); };
  const slab = f => [f.x - f.w / 2 - 0.05, f.x + f.w / 2 + 0.05, -4.2, f.front], sides = desks.map(f => swungRect(slab(f.loc)));
  const zones = [...fit(furniture).flatMap(f => between(f).map(([a, b]) => ({ area: [a, b, -3.95, under(f).z], busy: [...busy, ...sides, ...furniture.filter(q => q !== f).map(slab)], y: under(f).y, under: true }))), ...fit(desks).flatMap(f => between(f.loc).map(([a, b]) => ({ area: swungRect([a, b, -3.7, Math.min(under(f).z, 6)]), busy: [...busy, ...furniture.map(slab)], y: under(f).y, under: 'side' }))), { area, busy: [...busy, ...furniture.map(slab), ...sides], y: 0 }].map(z => ({ ...z, d: gap(z) })).sort((a, b) => a.d - b.d);
  let best = null, d = Infinity; for (const z of zones) { if (z.d >= d) break; const at = nearest(want, z.area, size, z.busy, 0.2), q = at && Math.hypot(at[0] - want[0], at[1] - want[1]); if (at && q < d) { d = q; best = { at, y: z.y, under: z.under }; } } return best;
}
const ahead = (list, id) => [...(list || [])].sort((a, b) => (b.id === id) - (a.id === id)); // l'objet tenu choisit sa place en premier
const shell = (r, m) => [r[0] - m, r[1] + m, r[2] - m, r[3] + m, ...r.slice(4)], shifted = (r, x, z) => [r[0] + x, r[1] + x, r[2] + z, r[3] + z, ...r.slice(4)];
function place(things, f, busy, gear, first) { // sur le meuble f ; le câble part vers l'arrière là où rien ne gêne
  for (const o of ahead(things, first)) if (o.on === f.id && !GEAR[o.type].wall) {
    const size = bulk(things, o), at = nearest([f.x + o.x, o.z], [f.x - f.w / 2 + 0.05, f.x + f.w / 2 - 0.05, -3.95, f.front - 0.15], size, busy, 0.2); if (!at) continue;
    const r = shifted(size, ...at); gear.push({ ...o, x: at[0], ...(f.h < DESK && { y: f.h }), z: at[1], rect: own(r, o), rel: at[0] - f.x }); busy.push(shell(r, 0.04));
  }
  for (const g of gear) if (g.on === f.id) { const back = g.rect[2] - 0.12; for (let i = 0; i < 60 && g.lane === undefined; i++) { const x = g.x + Math.ceil(i / 2) * 0.12 * (i % 2 ? 1 : -1), a = Math.min(x, g.x) - 0.06, b = Math.max(x, g.x) + 0.06; if (x > f.x - f.w / 2 + 0.3 && x < f.x + f.w / 2 - 0.3 && !busy.some(o => !(o[4] > 0.3) && (o[0] < x + 0.06 && o[1] > x - 0.06 && o[2] < back && o[3] > -3.7 || o[0] < b && o[1] > a && o[2] < back + 0.05 && o[3] > back - 0.05))) g.lane = x; } }
}
// Places de tout l'atelier, ou { error } si ça ne tient pas. first : l'objet que l'utilisateur tient ; il garde sa place, les autres s'écartent.
// out : rangements qui ne passent pas sous leur meuble dans cet univers ; ils attendent par terre, sans changer l'aménagement
export const plan = (l, first) => core(l, first, []);
// left : { hi, near } pour le mur gauche : fin de la place au sol côté coin, et ce qui dépasse du mur du fond dans le coin
function core(all, first, out, left) {
  const split = left || [...all.furniture, ...all.racks, ...(all.gear || []), all.sign, all.board].some(o => o?.side), l = split ? half(all, out, !!left) : all;
  const furniture = [], printers = [], racks = [], gear = [], err = error => ({ error }), nameOf = id => id === 'principal' ? tl('l’établi principal') : tl('ce meuble'), decor = DECOR[site.world], here = (l.gear || []).filter(o => present(l, o)), heaps = []; // only : objet propre à un univers ; heaps : piles de bobines sur les cartons
  const span = left ? [SIDE_LO, 3.7] : null, bay = [], panes = []; // fenêtres d'abord : le reste s'écarte ; leur hauteur est imposée
  for (const o of ahead(here.filter(o => GEAR[o.type].window), first)) { const { size, y } = GEAR[o.type], [w, h] = size(), at = nearest([o.x, y], [...span, y - h / 2, y + h / 2], [-w / 2, w / 2, -h / 2, h / 2], bay, 0.1); if (at) { bay.push([at[0] - w / 2, at[0] + w / 2, y - h / 2, y + h / 2]); panes.push({ ...o, x: at[0], y, z: -4, turn: 0, h }); } }
  const laden = r => [...l.racks, ...l.printers, ...here].some(o => o.on === r.id) || undefined, dims = r => boxOf({ ...r, loaded: laden(r) });
  const put = (r, x, y, z) => { const q = { ...r, x, y, z, loaded: laden(r), size: dims(r) }; racks.push(q); return q; };
  const perch = r => { // imprimantes posées sur un rangement, places comptées depuis son centre ; la bobine externe peut dépasser
    const busy = [], [w, , d] = boxOf(r), m = 0.7; let root = r; while (below(l, root)) root = below(l, root);
    return ahead(l.printers.filter(p => p.on === r.id), first).map(p => {
      if (!holds(r.type)) throw tl`On ne peut rien poser sur ${r.name}`;
      const b = body(p), t = PRINTERS[p.printer], base = hull([[-t.W / 2, t.W / 2, -t.D / 2, t.D / 2], ...(fixed(p) ? [] : solids(p, b.foot).slice(1).filter(q => !q[4]))].map(q => spun(q, b.o.turn))), size = [base.x0, base.x1, b.z0, base.z1]; let z = [-d / 2 - 0.1, d / 2 + m]; // ce qui touche le dessus y reste ; rien n'entre dans le mur
      if (b.foot.shelf) { if (root.on !== 'sol') throw tl('Son étagère est fixée au mur : mets d’abord l’AMS sur l’imprimante'); const c = 0.6 + (t.D - boxOf(root)[2]) / 2; z = c + base.z1 > z[1] ? null : [c + b.z0, c + base.z1]; }
      const at = z && nearest([p.x ?? 0, p.z ?? 0], [-w / 2 - m, w / 2 + m, ...z], size, busy, 0.2, b.parts); if (!at) throw busy.length ? tl`Pas assez de place sur ${r.name}` : tl`${t.name} est trop grand pour tenir sur ${r.name}`;
      busy.push(...b.parts.map(q => shell(shifted(q, ...at), 0.05))); return { ...b, x: at[0], z: at[1] };
    });
  };
  const pile = q => { // ce qui est empilé sur q, et la hauteur atteinte
    const up = l.racks.filter(r => r.on === q.id), top = q.y + q.size[1], held = perch(q); if (held.length && up.length) throw tl`On ne peut rien poser sur ${q.name}`;
    for (const b of held) printers.push({ ...b.o, foot: b.foot, x: q.x + b.x, y: top, z: q.z + b.z, rects: b.parts.map(r => shifted(r, q.x + b.x, q.z + b.z)) });
    if (!up.length) return top + Math.max(0, ...held.map(b => b.foot.h)); if (up.length > 1) throw tl('Un seul rangement peut être posé sur un autre');
    const no = cannotStack(up[0], q); if (no) throw no;
    return pile(put(up[0], q.x, top, q.z));
  };
  const load = (from, solid) => { for (let i = from; i < gear.length; i++) { // objets et bobines posés sur les cartons, du bas vers le haut ; solid : ce qui les entoure
    const s = gear[i], t = GEAR[s.type]; if (!t.top) continue; const top = s.rect[5], y = (s.y ?? DESK) + top - s.rect[4], busy = [...solid, ...gear.slice(from).filter(g => g !== s && !GEAR[g.type].flat).map(g => g.rect)];
    const [a, b, c, d] = t.rect.map(v => v * (s.k || 1)), half = Math.min(b - a, d - c) / 2 / (Math.abs(Math.cos(s.turn * Math.PI / 180)) + Math.abs(Math.sin(s.turn * Math.PI / 180))), flat = (s.turn || 0) % 90 ? [s.x - half, s.x + half, s.z - half, s.z + half] : s.rect.slice(0, 4); // de biais, le carré qui tient dans le dessus
    for (const o of ahead(here, first)) if (o.on === s.id && GEAR[o.type].free && !GEAR[o.type].floor) {
      const m = GEAR[o.type].decor ? 0.3 : 0, size = bulk(here, o), at = nearest([s.x + o.x, s.z + o.z], [flat[0] - m, flat[1] + m, flat[2] - m, flat[3] + m], [...size.slice(0, 4), top, top + size[5]], busy, 0.1); if (!at) continue; // un carton peut dépasser un peu
      const rect = own(shifted([...size.slice(0, 4), top, 0], ...at), o); gear.push({ ...o, x: at[0], y, z: at[1], under: s.under, rect, rel: at[0] - s.x, relz: at[1] - s.z }); busy.push(rect);
    }
    const nx = Math.floor((flat[1] - flat[0]) / PILE + EPS), nz = Math.floor((flat[3] - flat[2]) / PILE + EPS); let n = 0;
    for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) {
      const at = nearest([flat[0] + (flat[1] - flat[0]) * (u + 0.5) / nx, flat[2] + (flat[3] - flat[2]) * (v + 0.5) / nz], flat, [-1.03, 1.03, -1.03, 1.03, top, top + 1.95], busy, 0.1); if (!at) continue;
      busy.push([at[0] - 1.03, at[0] + 1.03, at[1] - 1.03, at[1] + 1.03, top, top + 1.95]); heaps.push({ x: at[0], y, z: at[1], lean: 0, under: s.under, on: s.id, id: `table:${s.id}:${n}`, label: tl`${titleOf(all, l.gear.find(g => g.id === s.id))}, pile ${++n}` });
    }
  } };
  const spread = r => [...l.racks.filter(q => q.on === r.id).map(spread), ...perch(r).map(b => [2 * Math.max(b.x + b.x1, -b.x - b.x0), 2 * Math.max(b.z + b.z1, -b.z - b.z0), b.foot.h])].reduce((a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), a[2] + b[2]], [dims(r)[0], dims(r)[2], here.some(o => o.on === r.id) ? Infinity : dims(r)[1]]); // largeur, profondeur et hauteur de toute la pile : le rangement du dessus peut dépasser
  const wall = (id, cx, top, min) => { let y = Math.max(min, top + 1.6); l.racks.filter(r => r.on === id && r.type === 'mural').forEach(r => { // au-dessus du meuble, décalé si un voisin gêne
    const [w, h] = sizeOf(r), busy = [...bay, ...racks.map(q => [q.x - q.size[0] / 2, q.x + q.size[0] / 2, q.y, q.y + q.size[1]]), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, p.y, p.y + p.foot.h])];
    const at = nearest([cx, y], [...(span || [Math.min(-13, cx - w / 2 - 0.2), cx + w / 2 + 40]), 8, Math.max(left ? 31 : 27.5, y + h)], [-w / 2 - 0.2, w / 2 + 0.2, 0, h], busy, 0.25); if (!at) throw tl`Pas assez de place au mur pour ${r.name}`;
    put(r, at[0], at[1], -2.55); y = at[1] + h + 1.6; }); };
  try {
    for (const r of l.racks) { const seen = new Set(); let o = r; while (o) { if (seen.has(o.id)) throw tl('Ces rangements se portent l’un l’autre'); seen.add(o.id); o = below(l, o); } if (r.type === 'mural' && (below(l, r) || tuckedIn(r))) throw tl('Un rack mural s’accroche au mur'); if (r.type !== 'mural' && r.on === 'mur') throw tl('Seul un rack mural s’accroche au mur'); }
    // Le long du mur : l'établi principal, puis meubles et rangements au sol. Un petit rangement peut aussi aller à gauche de l'établi.
    const posts = stations(l, out).map(id => { const f = l.furniture.find(o => o.id === id), r = f ? null : l.racks.find(o => o.id === id); return { id, f, r, w: f ? FURNITURE[f.type].w : spread(r)[0], want: out.includes(id) ? undefined : (f || r).x, hold: id === first }; });
    const free = posts.some(p => p.want !== undefined), aside = []; let x = FIRST_X;
    if (free && !left) for (const p of [...posts].sort((a, b) => b.hold - a.hold)) if (p.r && p.want < -9.5 && aside.reduce((s, q) => s + q.w + 0.3, p.w) <= 3.9) aside.push(p);
    const right = posts.filter(p => !aside.includes(p)), known = right.filter(p => p.want !== undefined).sort((a, b) => a.want - b.want);
    if (left) for (const p of right) if (p.want === undefined) { let end = left.hi; for (const q of [...known].reverse()) { if (end - q.want - q.w / 2 >= p.w + 0.3) break; end = Math.min(end, q.want - q.w / 2 - 0.3); } p.want = end - p.w / 2; known.push(p); known.sort((a, b) => a.want - b.want); } // au mur gauche, on part du coin
    for (const p of right) if (p.want === undefined) { if (free) { x = FIRST_X; for (const q of known) { if (q.want - q.w / 2 - x >= p.w + GAP) break; x = Math.max(x, q.want + q.w / 2 + GAP); } } p.want = x + p.w / 2; x += p.w + GAP; known.push(p); known.sort((a, b) => a.want - b.want); } // un nouveau venu prend le premier trou assez large
    line(aside, -13.7, -9.8, 0.3); if (!(left ? line(right, SIDE_LO, left.hi, 0.3) : line(right, free ? 9.7 : FIRST_X, 110, free ? 0.3 : GAP))) throw tl('Plus de place le long du mur');
    x = Math.max(FIRST_X, ...right.map(p => p.at + p.w / 2 + GAP)); const spots = [], above = [];
    for (const p of posts) if (p.r) { if (p.r.type === 'mural') put(p.r, p.at, 9, -2.55); else { const d = boxOf(p.r)[2]; if (p.r.turn % 180 && d > 8) throw tl`${p.r.name} est trop long pour être tourné`; pile(put(p.r, p.at, 0, -3.85 + d / 2)); } }
    for (const f of l.furniture) {
      const id = f.id, main = id === 'principal', w = FURNITURE[f.type].w, cx = main ? 0 : posts.find(p => p.id === id).at, h = FURNITURE[f.type].h ?? DESK, edge = FURNITURE[f.type].front ?? 3.2, it = { ...f, x: cx, z: 0, w, h, front: edge, main, name: main ? tl('Établi principal') : `${FURNITURE[f.type].name} ${all.furniture.filter(q => q.type === f.type && q.id !== 'principal').findIndex(q => q.id === f.id) + 1}` }; furniture.push(it);
      const items = [...l.printers.filter(p => p.on === id).map(p => { const b = body(p), { turn } = b.o, D = PRINTERS[p.printer].D, z = turn ? -3.25 - b.z0 : Math.min(-3.25 + D / 2, edge - D / 2);
          if (!turn && D > edge + 4) throw tl`${PRINTERS[p.printer].name} est trop grand pour ${nameOf(id)}`; if (turn && z + b.z1 > edge + 0.3) throw tl`${PRINTERS[p.printer].name} ne tient pas dans ce sens`; return { ...b, fixed: !!b.foot.shelf, w: b.x1 - b.x0, z }; }),
        ...l.racks.filter(r => r.on === id && r.type !== 'mural').map(r => { const [w, , d] = boxOf(r); if (d > edge + 3.2 || w > FURNITURE[f.type].w - 0.2) throw tl`${r.name} est trop grand pour ${nameOf(id)}`; const [W, D, H] = spread(r); return { o: r, rack: true, parts: [[-W / 2, W / 2, -D / 2, D / 2, 0, H]], w: W, x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, z: Math.min(-2.9 + d / 2, edge - d / 2) }; })];
      const shy = here.filter(o => o.on === id && !GEAR[o.type].wall).map(o => { return shifted(turned(GEAR[o.type], o), cx + o.x, o.z); });
      if (!seat(it, items, first, shy)) throw tl`Pas assez de place sur ${nameOf(id)}`;
      let top = h; const busy = [], front = [];
      for (const q of items) {
        for (const r of q.parts.map(r => shell(shifted(r, q.X, q.Z), 0.05))) { busy.push(r); if (!(r[4] > 2.1)) front.push([r[0] - 0.05, r[1] + 0.05, -4.1, q.rack ? r[3] + 0.05 : 3.2]); } // aucune pile de bobines devant une imprimante ; dessous, s'il reste 21 cm
        if (q.rack) top = Math.max(top, pile(put(q.o, q.X, h, q.Z))); else { printers.push({ ...q.o, foot: q.foot, x: q.X, y: h, z: q.Z }); top = Math.max(top, h + q.foot.h); }
      }
      const mine = gear.length; const near = [...busy]; place(here, it, busy, gear, first); load(mine, near); spots.push(...freeSpots(it, [...front, ...gear.slice(mine).map(g => shell(g.rect, 0.04))])); above.push([id, cx, top, main ? 17.9 : 15.5]);
    }
    const sunk = [], carries = r => r.id === first || [...l.printers, ...here].some(o => o.on === r.id && o.id === first) || l.racks.some(q => q.on === r.id && carries(q));
    for (const r of ahead(l.racks, first)) if (tuckedIn(r) && !out.includes(r.id)) { // sous un meuble, entre ses pieds ; un rangement haut reste devant la traverse arrière
      const f = furniture.find(f => f.id === tuckedIn(r)), u = f ? under(f) : decor.under, [W, D, H] = spread(r), size = [-W / 2, W / 2, -D / 2, D / 2], back = H > u.h ? -2.4 : -3.95, end = Math.min(u.z, (f?.front ?? 3.2) + 0.2);
      const want = f && [f.x + (r.x ?? 0), r.z ?? 2.9 - D / 2], room = f && H <= u.rack ? between(f, u).filter(([a, b]) => W <= b - a + EPS && D <= end - back + EPS) : [], far = q => Math.hypot(q[0] - want[0], q[1] - want[1]);
      const at = room.map(([a, b]) => nearest(want, [a, b, back, end], size, sunk, 0.2)).filter(Boolean).sort((a, b) => far(a) - far(b))[0];
      if (!at) { if (carries(r)) throw room.length ? tl`Pas assez de place sous ${nameOf(tuckedIn(r))}` : tl`${r.name} est trop grand pour passer sous ${nameOf(tuckedIn(r))}`; return left ? { out: [...out, r.id] } : core(all, first, [...out, r.id]); }
      const q = put(r, at[0], u.y, at[1]); q.under = f.id; pile(q); sunk.push(shell(shifted(size, ...at), 0.1));
    }
    for (const a of above) wall(...a); // une fois tous les voisins connus
    // Au mur : l'affiche TigerSquad, les racks accrochés librement, le nuancier
    const tops = [...racks.map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.y + r.size[1]]), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, p.y + p.foot.h])].filter(([a, b]) => a < 16.9 && b > 11.9).map(t => t[2]);
    const shift = Math.max(0, x - 18), sign = { id: 'sign', x: 14.4, y: Math.max(15.1, ...tops.map(t => t + 3.6)) }, S = [-2.5, 2.5, -3.3, 3.4]; // l'affiche remonte si quelque chose de haut passe devant
    const atSign = !!all.sign?.side === !!left, board = decor.board && !all.board?.out && !!all.board?.side === !!left ? { x: 0, y: BOARD_Y } : null, side = r => [r.x - r.size[0] / 2 - 0.2, r.x + r.size[0] / 2 + 0.2, r.type === 'mural' ? r.y - 0.6 : 0, r.y + r.size[1] + 0.3];
    const flat = [...(left ? [...bay, ...left.near.map(r => [r[0], r[1], r[4], r[5]])] : decor.wall(shift)), ...racks.filter(r => r.type === 'mural').map(side)], front = [...racks.filter(r => r.type !== 'mural').map(side), ...printers.map(p => [p.x + p.foot.x0, p.x + p.foot.x1, 0, p.y + p.foot.h + 0.3])];
    const hang = (o, size) => { const thin = GEAR[o.type]?.thin, tools = o.id === 'board', far = GEAR[o.type]?.high || tools, at = nearest([o.x ?? 0, o.y ?? 20], [...(span || [-13, 16 + Math.max(4, shift) + (far ? 24 : 0)]), thin ? 1.2 : 8, far ? 42 : left ? 31 : 27.5], size, thin || tools ? flat : [...flat, ...front], 0.25); if (at) flat.push([at[0] + size[0], at[0] + size[1], at[1] + size[2], at[1] + size[3]]); return at; };
    if (atSign && !l.sign) flat.push([sign.x + S[0], sign.x + S[1], sign.y + S[2], sign.y + S[3]]);
    if (board && !l.board) flat.push([board.x + BOARD[0], board.x + BOARD[1], board.y + BOARD[2], board.y + BOARD[3]]);
    for (const o of ahead([...(l.sign ? [{ ...l.sign, id: 'sign' }] : []), ...(board && l.board ? [{ ...l.board, id: 'board' }] : []), ...l.racks.filter(r => r.on === 'mur'), ...here.filter(o => GEAR[o.type].wall && !GEAR[o.type].window)], first)) {
      if (o.id === 'sign') { const at = hang(o, S); if (at) [sign.x, sign.y] = at; }
      else if (o.id === 'board') { const at = hang(o, BOARD); if (at) [board.x, board.y] = at; }
      else if (o.positions) { const [w, h] = sizeOf(o), at = hang(o, [-w / 2 - 0.2, w / 2 + 0.2, -0.6, h + 0.3]); if (!at) throw tl`Pas assez de place au mur pour ${o.name}`; put(o, at[0], at[1], -2.55); }
      else { const [w, h] = GEAR[o.type].size(o), at = hang(o, [-w / 2, w / 2, -h / 2, h / 2]); if (at) gear.push({ ...o, x: at[0], y: at[1], z: -4, turn: 0, h }); }
    }
    gear.push(...panes); if (racks.length < l.racks.length) throw tl('Un rangement n’est posé sur rien');
    const desks = []; let signs = { signX: sign.x, signY: sign.y, signSide: atSign && !!left }, boards = { boardX: board?.x, boardY: board?.y, boardSide: !!board && !!left };
    if (split && !left) { // le mur gauche, une fois le coin connu
      const solid = [...racks.map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.z - r.size[2] / 2, r.z + r.size[2] / 2, r.y, r.y + r.size[1]]), ...printers.flatMap(p => (p.rects || []).map(r => [...r.slice(0, 4), p.y, p.y + r[5]]))];
      const side = core(all, first, out, { hi: -Math.max(3.9, ...solid.filter(r => r[0] < -6.6 && r[4] < 9).map(r => r[3] + 0.3)), near: [...solid, ...gear.filter(g => g.on === 'mur').map(g => { const [w, h] = GEAR[g.type].size(g); return [g.x - w / 2, g.x + w / 2, -4, -1.8, g.y - h / 2, g.y + h / 2]; })].filter(r => r[0] < -11.5).map(unswung) });
      if (side.out) return core(all, first, side.out); if (side.error) return side;
      desks.push(...side.furniture.map(swung)); furniture.push(...desks); printers.push(...side.printers.map(swung)); racks.push(...side.racks.map(swung)); gear.push(...side.gear.map(swung)); heaps.push(...side.spots.map(swung));
      if (!atSign) signs = { signX: side.signX, signY: side.signY, signSide: true }; if (side.boardX !== undefined) boards = { boardX: side.boardX, boardY: side.boardY, boardSide: true };
    }
    const low = gear.length, own0 = furniture.filter(f => !f.loc), slabs = [...own0.map(f => [f.x - f.w / 2, f.x + f.w / 2, -4.2, f.front, under(f).h, Infinity]), ...desks.map(f => swungRect([f.loc.x - f.w / 2, f.loc.x + f.w / 2, -4.2, f.front, under(f).h, Infinity]))];
    for (const o of ahead(here, first)) if (GEAR[o.type].free && !l.furniture.some(f => f.id === o.on)) { // par terre, ou sur un rangement
      const q = racks.find(r => r.id === o.on), size = bulk(here, o), busy = [...gear.filter(g => g.on === o.on && !GEAR[g.type].flat).map(g => g.rect), ...(q ? printers.flatMap(p => p.on === q.id ? p.rects : []) : racks.filter(r => (r.y === 0 || r.under) && r.type !== 'mural').map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.z - r.size[2] / 2, r.z + r.size[2] / 2]))]; if (q ? !flatTop(q.type) || racks.some(r => r.on === q.id) : o.on !== 'sol') continue;
      const [cx, cz] = q ? [q.x, q.z] : [0, 0], m = GEAR[o.type].decor ? 0.7 : 0; // un carton peut dépasser un peu
      const s = q ? { y: q.y + q.size[1], at: nearest([cx + o.x, cz + o.z], [q.x - q.size[0] / 2 - m, q.x + q.size[0] / 2 + m, Math.max(-3.95, q.z - q.size[2] / 2 - m), q.z + q.size[2] / 2 + m], size, busy, 0.2) } : ground(o, size, own0, busy, Math.max(30, x + 14), gear.filter(g => GEAR[g.type].flat).map(g => g.rect), desks);
      if (s?.at) gear.push({ ...o, x: s.at[0], y: s.y, z: s.at[1], under: s.under, rect: own(shifted(size, ...s.at), o), rel: s.at[0] - cx, relz: s.at[1] - cz });
    }
    for (const g of gear.slice(low)) if (g.on !== 'sol') { g.rect[4] += g.y; g.rect[5] += g.y; } // hauteurs comptées du sol
    load(low, [...slabs, ...racks.map(r => [r.x - r.size[0] / 2, r.x + r.size[0] / 2, r.z - r.size[2] / 2, r.z + r.size[2] / 2, r.y, r.y + r.size[1]]), ...printers.flatMap(p => (p.rects || []).map(r => [...r.slice(0, 4), p.y + r[4], p.y + r[5]]))]);
    for (const [list, order] of [[printers, all.printers], [furniture, all.furniture]]) list.sort((a, b) => order.findIndex(p => p.id === a.id) - order.findIndex(p => p.id === b.id)); // l'ordre relie chaque imprimante à celle de Home Assistant : changer de support n'y touche pas
    const seen = {}; printers.forEach(q => { const n = PRINTERS[q.printer].name; seen[n] = (seen[n] || 0) + 1; q.name = seen[n] > 1 ? tl`${n} n° ${seen[n]}` : n; });
    return { furniture, printers, racks, gear, spots: [...spots, ...heaps], shift, ...signs, ...boards };
  } catch (e) { if (typeof e === 'string') return err(e); throw e; }
}
// pourquoi r ne peut pas être empilé sur q, ou rien
export function cannotStack(r, q) { const s = boxOf(r), t = boxOf(q); return r.type === 'mural' ? tl('Un rack mural s’accroche au mur') : !flatTop(q.type) ? tl`On ne peut rien poser sur ${q.name}` : s[0] > t[0] + 0.7 || s[2] > t[2] + 0.7 ? tl`${r.name} est trop grand pour tenir sur ${q.name}` : ''; }
// garde dans l'aménagement les places calculées : rien ne bouge plus tout seul ensuite
const at3 = v => Math.round(v * 1000) / 1000;
export function bake(l, p, turns = 3) {
  const own = q => q.loc || q; p = { ...p, furniture: p.furniture.map(own), printers: p.printers.map(own), racks: p.racks.map(own), gear: p.gear.map(own) }; // chaque mur dans son repère
  const mid = id => p.furniture.find(f => f.id === id)?.x, keep = (o, c) => { delete o.x; delete o.y; delete o.z; for (const k in c) o[k] = at3(c[k]); };
  for (const f of l.furniture.slice(1)) keep(f, { x: mid(f.id) });
  for (const q of p.printers) { const r = p.racks.find(r => r.id === q.on); keep(l.printers.find(o => o.id === q.id), r ? { x: q.x - r.x, z: q.z - r.z } : { x: q.x - mid(q.on), z: q.z }); }
  for (const q of p.racks) { const o = l.racks.find(r => r.id === q.id); if (o.on === 'mur') keep(o, { x: q.x, y: q.y }); else if (o.on === 'sol') keep(o, { x: q.x }); else if (tuckedIn(o)) { if (q.under) keep(o, { x: q.x - mid(q.under), z: q.z }); } else if (o.type !== 'mural' && mid(o.on) !== undefined) keep(o, { x: q.x - mid(o.on), z: q.z }); else keep(o, {}); }
  for (const q of p.gear) { const o = l.gear.find(g => g.id === q.id); if (o.on === 'mur') Object.assign(o, { x: at3(q.x), y: at3(q.y) }); else Object.assign(o, { x: at3(q.rel), z: at3(q.relz ?? q.z) }); }
  if (l.sign) Object.assign(l.sign, { x: at3(p.signX), y: at3(p.signY) }); if (l.board && p.boardX !== undefined) Object.assign(l.board, { x: at3(p.boardX), y: at3(p.boardY) });
  if (turns) { const q = plan(l); if (!q.error) bake(l, q, turns - 1); } // ce qui est gardé doit redonner la même chose au prochain chargement
  return l;
}
// oublie les places choisies : retour au rangement automatique
export function tidy(l) { for (const o of [...l.furniture, ...l.printers, ...l.racks]) { if (o.on === 'mur') { o.on = 'principal'; delete o.side; } delete o.x; delete o.y; delete o.z; delete o.turn; } delete l.sign; if (!l.board?.out) delete l.board; return l; }
// retire un meuble, un rangement ou un carton ; ce qui était dessus descend d'un cran
export function drop(l, id) {
  const g = l.gear.find(o => o.id === id); if (g) { l.gear = l.gear.filter(o => o !== g); l.gear.forEach(o => { if (o.on === id) Object.assign(o, { on: g.on, x: g.x + o.x, z: g.z + o.z }); }); return; }
  const r = l.racks.find(o => o.id === id), to = r ? r.on : 'sol'; l.racks = l.racks.filter(o => o.id !== id); l.racks.forEach(o => { if (o.on === id || tuckedIn(o) === id) { rehome(o, to); if (r?.side && to === 'sol') o.side = true; } });
  if (r) l.gear.forEach(o => { if (o.on === id) Object.assign(o, { on: 'sol', x: 0, z: 6 }); });
  l.furniture = l.furniture.filter(o => o.id !== id); l.printers = l.printers.filter(o => o.on !== id); const gone = l.gear.filter(o => climb(l, o).at(-1).on === id); l.gear = l.gear.filter(o => !gone.includes(o));
}
// pose une imprimante ; ce qui la gêne sur un rangement descend par terre
export function settleOn(l, id, on, at) {
  Object.assign(rehome(l.printers.find(p => p.id === id), on), at); const p = plan(l, id), r = p.racks?.find(r => r.id === on);
  if (r) l.gear.forEach(o => { if (o.on === on && present(l, o) && !p.gear.some(g => g.id === o.id)) Object.assign(o, { on: 'sol', x: r.x, z: 6 }); });
}
export const occupied = (l, id, self) => [...l.racks, ...l.printers].some(o => o.on === id && o.id !== self); // un rangement porte un autre rangement ou des imprimantes, pas les deux
// son rangement a disparu ou a rétréci dans TigerTag : l'imprimante passe sur le premier meuble libre, sinon sur une table ajoutée
function land(l, p) {
  const on = l.furniture.map(f => f.id).find(on => !plan({ ...l, printers: l.printers.map(q => q === p ? rehome({ ...q }, on) : q) }).error); if (on) return rehome(p, on);
  if (l.furniture.length < MAX.furniture) { const id = newId(l.furniture, 'f'); l.furniture.push({ id, type: 'table' }); return rehome(p, id); }
  l.printers.splice(l.printers.indexOf(p), 1);
}
export const fits = (type, r) => type === 'mural' ? r.depths === 1 : type === 'boite' ? r.levels === 1 : type === 'dome' ? r.levels === 1 && r.depths === 1 : true; // forme possible pour ces dimensions
// Racks TigerTag : dimensions et noms imposés, forme et place choisies ici
export function adopt(l, real) {
  const n = structuredClone(l), ids = {}, keep = n.racks.filter(r => r.mine), old = n.racks.filter(r => !r.mine);
  n.racks = real.map(t => {
    const o = old.find(r => r.id === t.id) || old.find(r => r.name.toLowerCase() === t.name.toLowerCase() && !real.some(q => q.id === r.id)), box = t.levels === 1 && t.depths <= 2, type = o && fits(o.type, t) ? o.type : t.levels === 1 && t.positions > 8 && t.depths === 1 ? 'mural' : box ? 'boite' : 'armoire';
    if (o) ids[o.id] = t.id; const q = { ...t, type, on: o ? o.on : type === 'mural' || box ? 'principal' : 'sol', tt: true }; for (const k of ['x', 'y', 'z', 'turn', 'dark', 'side']) if (o?.[k] !== undefined) q[k] = o[k]; return q;
  }).concat(keep);
  const known = new Set([...n.furniture, ...n.racks, ...(n.gear || [])].map(o => o.id));
  n.racks.forEach(r => { r.on = ids[r.on] || r.on; if (r.on !== 'sol' && r.on !== 'mur' && !known.has(tuckedIn(r) || r.on)) rehome(r, 'sol'); }); n.gear?.forEach(o => { o.on = ids[o.on] || o.on; if (GEAR[o.type]?.free && o.on !== 'sol' && !known.has(o.on)) Object.assign(o, { on: 'sol', x: 0, z: 6 }); }); n.order = stations({ ...n, order: (n.order || []).map(id => ids[id] || id) });
  for (const p of [...n.printers]) { p.on = ids[p.on] || p.on; if (n.furniture.some(f => f.id === p.on)) continue; if (!n.racks.some(r => r.id === p.on && holds(r.type)) || (plan(n).error && !plan({ ...n, printers: n.printers.filter(q => q !== p) }).error)) land(n, p); }
  for (const r of n.racks) if (plan(n).error) rehome(r, 'sol'); // au pire, tout par terre
  return n;
}
export const canShelf = p => p.ams.length > 0 && p.ams.every(box);
export const second = p => box(p.ams[0]) ? PRINTERS[p.printer].ams.filter(box) : []; // AMS possibles en deuxième
export const newId = (list, k) => { let n = 1; while (list.some(o => o.id === k + n)) n++; return k + n; };

export const LAMPS = ['plafond', 'sign']; // lumières sans objet dans l'aménagement : celles qui sont éteintes sont listées dans l.dark
// Aménagement d'avant le décor mobile : le décor de chaque univers et les cartons des armoires deviennent des objets, à la même place. dark : le PC était éteint
export function furbish(l, dark) {
  if (l.bay !== false) { l.gear.push({ id: 'g0', ...BAY }); l.bay = false; } // aménagement d'avant les fenêtres mobiles : la baie devient un objet ; g0 : jamais donné par newId, les autres gardent leur numéro
  if (l.decor) return l; const p = plan(l); if (p.error) return l; l.decor = true; const put = o => l.gear.push({ id: newId(l.gear, 'g'), turn: 0, ...o });
  for (const [only, list] of Object.entries(FIRST_DECOR)) for (const { dx, ...o } of list) put({ ...o, only, ...(dx === undefined ? {} : { x: dx + p.shift }), ...(dark && o.type === 'tour' ? { dark: true } : {}) });
  for (const q of p.racks) if (q.type === 'armoire' && q.y === 0 && !q.loaded) put({ type: 'carton', on: q.id, x: 0.1, z: 0.3 });
  return l;
}
const isDecor = o => !!GEAR[o.type].decor;
export function valid(l) {
  const dark = Array.isArray(l.dark) && l.dark.includes('pc');
  if (!l.blue && Array.isArray(l.gear)) { l.blue = true; if (l.gear.length < MAX.gear) l.gear.push({ id: newId(l.gear, 'g'), ...BLUE }); } // aménagement d'avant les bandeaux réglables : le bleu du Bureau maker devient un objet
  if (l.dark !== undefined) l.dark = Array.isArray(l.dark) ? LAMPS.filter(k => l.dark.includes(k)) : [];
  if (l.power !== undefined) l.power = Object.fromEntries(Object.entries(l.power || {}).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => [k, Math.max(0.1, Math.min(2, v))])); // intensité par lumière, 1 = d'origine
  if (l.board !== undefined && !l.board?.out && !(Number.isFinite(l.board?.x) && Number.isFinite(l.board?.y))) delete l.board;
  if (Array.isArray(l.gear)) for (const o of l.gear) if (GEAR[o.type]?.window) Object.assign(o, { on: 'mur', side: true, y: GEAR[o.type].y });
  for (const [o, ok] of [...(l.furniture || []).map(f => [f, f.id !== 'principal']), ...(l.racks || []).map(r => [r, r.on === 'mur' || (r.on === 'sol' && r.type !== 'mural')]), ...(Array.isArray(l.gear) ? l.gear : []).map(g => [g, g.on === 'mur']), [l.sign, true], [l.board, true]]) if (o && o.side !== undefined && !(o.side === true && ok)) delete o.side;
  l.furniture?.forEach?.(f => { if (f.color !== undefined && !/^#[0-9a-f]{6}$/i.test(f.color)) delete f.color; if (f.led !== undefined && !(f.led = cleanLed(f.led))) delete f.led; }); l.gear?.forEach?.(o => { if (o.type === 'led') { o.led = cleanLed(o.led) || newLed(); if (!(o.w >= 2 && o.w <= 40)) o.w = 10; } if (o.only !== undefined && !Object.hasOwn(DECOR, o.only)) delete o.only; });
  if (Array.isArray(l.gear)) l.gear = l.gear.filter(o => Object.hasOwn(GEAR, o.type)); // objet inconnu de cette version : retiré, le reste de l'aménagement est gardé
  try { unhook(l); furbish(l, dark); } catch { /* aménagement illisible : refusé plus bas */ }
  l.gear?.forEach?.(o => { if (GEAR[o.type]?.text) { o.txt = cleanText(o.txt); if (o.font !== undefined && !Object.hasOwn(FONTS, o.font)) delete o.font; } if (o.dash !== undefined && !PATH.test(o.dash)) delete o.dash; if (o.web !== undefined && (!o.web || address(o.web) !== o.web)) delete o.web; if (o.cams !== undefined && !(o.cams = cleanCams(o.cams))) delete o.cams; });
  if (Array.isArray(l.printers)) l.printers.forEach(p => { if (p.pad !== undefined && !(PRINTERS[p.printer]?.pad && Object.hasOwn(PADS, p.pad))) delete p.pad; if (p.piece !== undefined && !Object.hasOwn(MODELS, p.piece)) delete p.piece; if (p.ha !== undefined && !(typeof p.ha === 'string' && /^(none|(ha|studio):\P{Cc}{1,160})$/u.test(p.ha))) delete p.ha; });
  const ids = l.furniture.map(f => f.id), num = o => ['x', 'y', 'z', 'turn'].every(k => o[k] === undefined || Number.isFinite(o[k]));
  if (![...l.furniture, ...l.printers, ...l.racks, ...(l.gear || [])].every(num) || !l.racks.every(r => !(r.turn % 90)) || (l.sign && !(Number.isFinite(l.sign.x) && Number.isFinite(l.sign.y))) || !l.gear?.every(o => o.k === undefined || (o.k >= 0.3 && o.k <= 5))) return false;
  return ids[0] === 'principal' && ids.length <= MAX.furniture && l.printers.length <= MAX.printers && new Set(ids).size === ids.length && new Set(l.printers.map(p => p.id)).size === l.printers.length
    && l.furniture.every(f => Object.hasOwn(FURNITURE, f.type)) && l.printers.every(p => (ids.includes(p.on) || l.racks.some(r => r.id === p.on && holds(r.type))) && Object.hasOwn(PRINTERS, p.printer) && p.ams.length <= 2 && p.ams.every(a => PRINTERS[p.printer].ams.includes(a)) && [undefined, true, false].includes(p.ext) && [undefined, '', 'hs', 'ok'].includes(p.state) && (p.ams.length < 2 || p.ams.every(box))) && Array.isArray(l.racks) && l.racks.length <= MAX.racks + 20 && new Set([...ids, ...l.racks.map(r => r.id)]).size === ids.length + l.racks.length
    && Array.isArray(l.gear) && l.gear.filter(o => !isDecor(o)).length <= MAX.gear && l.gear.filter(isDecor).length <= MAX.decor && l.gear.every(o => Object.hasOwn(GEAR, o.type) && (GEAR[o.type].wall ? o.on === 'mur' && Number.isFinite(o.y) : ((ids.includes(o.on) && !GEAR[o.type].floor) || (GEAR[o.type].free && (o.on === 'sol' || l.racks.some(r => r.id === o.on) || l.gear.some(g => g.id === o.on && GEAR[g.type].top)))) && Number.isFinite(o.z)) && Number.isFinite(o.x) && [o.color, o.color2].every(c => c === undefined || /^#[0-9a-f]{6}$/i.test(c)))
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
  let l = { ...structuredClone(LAYOUT), printers: [], racks: [], order: ['f1'], decor: true }; // le décor attend que les tables soient posées
  for (const { model, ams } of list) {
    const key = Object.keys(PRINTERS).find(k => PRINTERS[k].name.toLowerCase().replace(/[^a-z0-9]/g, '') === model); if (!key || l.printers.length >= MAX.printers) continue; // modèle absent du catalogue
    const can = PRINTERS[key].ams, own = ams.map(a => can.includes(UNITS[a]) ? UNITS[a] : a === 'ams' && can.includes('ams2') ? 'ams2' : null), n = own.includes(null) ? own.indexOf(null) : own.length, f = newId(l.furniture, 'f');
    const tries = [2, 1, 0].filter(k => k <= n || !k).flatMap(k => [...l.furniture.map(o => o.id), f].map(on => { const t = structuredClone(l); if (on === f) t.furniture.push({ id: f, type: 'table' }); t.printers.push({ id: newId(l.printers, 'm'), on, printer: key, ams: own.slice(0, k), mount: 'cote', ext: true }); return t; }));
    l = tries.find(valid) || l;
  }
  delete l.decor; return furbish(l);
}
export const load = (ha, list) => furbish(ha ? read(HA) || starter(list) : read(DEMO) || structuredClone(LAYOUT));
export const save = (l, ha) => localStorage.setItem(ha ? HA : DEMO, JSON.stringify(l));
