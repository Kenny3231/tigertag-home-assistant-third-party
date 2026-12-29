// Une imprimante et son AMS : trajet du filament, bobine qui tourne, pièce qui monte.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, phys, glass, glow, reg, box, rod, plate, FONT } from './parts.js';
import { buildPrinter } from './printers.js';
import { buildAms } from './ams.js';
import { liftOn, R_OUT } from './spool.js';
import { footprint, holder } from './layout.js';
import { PADS } from './gear.js';
import { duration, working } from './ha.js';
import { model, lid } from './pieces.js';
import { tl } from './i18n.js';

const FEED = 0.35, BLANK = new THREE.Color(0xf2f2ef), V = (x, y, z) => new THREE.Vector3(x, y, z);
let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const setMachineCalm = v => { calm = v; };

class Span extends THREE.Curve { // portion [a, b] d'une courbe
  constructor(curve, a, b) { super(); Object.assign(this, { curve, a, b, arcLengthDivisions: 90 }); }
  getPoint(t, o) { return this.curve.getPoint(this.a + (this.b - this.a) * t, o); }
}
const stripes = T.label(128, 8, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, 14, h); }); // repère discret : sans lui on ne verrait pas le fil avancer
stripes.wrapS = THREE.RepeatWrapping;

// hauteur de l'axe d'une bobine posée dans un emplacement d'AMS
export const axisHeight = (sl, radius = R_OUT) => sl.hub ? 0 : liftOn(radius, sl.half, sl.rollers);

function drawScreen(m) {
  const tex = m.printer.screen.userData.tex, c = tex.image.getContext('2d'), w = c.canvas.width, h = c.canvas.height, F = 'Bahnschrift, Arial', l = m.live, pct = l ? (l.pct ?? 0) / 100 : m.progress, s = m.slots[m.active];
  c.fillStyle = '#0b0d0e'; c.fillRect(0, 0, w, h); tex.needsUpdate = true; m.printer.screen.material.emissiveIntensity = m.hs === 'Hors ligne' ? 0.4 : 1.25;
  const right = (...t) => { c.textAlign = 'right'; c.font = `400 27px ${F}`; t.filter(Boolean).forEach((x, i) => c.fillText(x, w - 24, 60 + i * 38)); c.textAlign = 'left'; };
  if (m.hs || l && !working(l)) { // rien en cours : pas de vieux chiffres
    c.fillStyle = m.hs ? '#f2c200' : '#f2f4f4'; c.font = `600 ${m.hs ? 50 : 60}px ${F}`; c.fillText(tl(m.hs || l.status), 24, 96);
    if (l && !l.off) { c.fillStyle = '#aab2b3'; c.font = `400 27px ${F}`; [l.nozzle && tl`Buse ${l.nozzle}`, l.bed && tl`Plateau ${l.bed}`, l.chamber && tl`Chambre ${l.chamber}`].filter(Boolean).forEach((x, i) => c.fillText(x, 26, 146 + i * 36)); }
    return;
  }
  c.fillStyle = '#17b255'; c.fillRect(24, h - 52, (w - 48) * pct, 12); c.fillStyle = '#25292b'; c.fillRect(24 + (w - 48) * pct, h - 52, (w - 48) * (1 - pct), 12);
  c.fillStyle = '#f2f4f4'; c.font = `600 74px ${F}`; c.fillText(`${Math.round(pct * 100)} %`, 24, 96); c.font = `400 27px ${F}`; c.fillStyle = '#aab2b3';
  c.fillText(l ? l.status === 'Impression' ? l.left === null ? '' : tl`Reste ${duration(l.left)}` : tl(l.status) : tl('Démo'), 26, 140);
  if (!l || l.layers) c.fillText(l ? tl`Couche ${l.layer ?? 0} / ${l.layers}` : tl`Couche ${m.at} / ${m.piece.layers}`, 26, 178);
  c.fillStyle = '#f2f4f4'; if (l) right(l.nozzle && tl`Buse ${l.nozzle}`, l.bed && tl`Plat. ${l.bed}`, l.chamber && tl`Ch. ${l.chamber}`); else right(tl`Buse ${'220 °C'}`, tl`Plateau ${'55 °C'}`, !s ? tl('Pas de filament') : s.ext ? tl('Bobine externe') : tl`Bobine T${m.active + 1}`);
}
// rubalise jaune et noire : une seule bande fusionnée qui épouse la machine (façade en croix puis flancs, ou colonnes et portique pour la série A), plus un panneau d'état
function barrier(p, why) {
  const g = new THREE.Group(), { W, D, H, open, delta, mono, bed: bs, name, tools, face, cx = W * 0.33, col = [0.2, 0.23] } = p.t, TW = 0.34, P = 3 * TW, cz = -D * 0.17, L = { pos: [], uv: [], idx: [] };
  const strip = (pts, ns, w = TW, off = 0) => { // ruban de largeur w le long de pts ; bouts relevés, légère ondulation
    const n = pts.length, s = [0], i0 = L.pos.length / 3; for (let i = 1; i < n; i++) s[i] = s[i - 1] + pts[i].distanceTo(pts[i - 1]);
    for (let i = 0; i < n; i++) {
      const wd = pts[Math.min(i + 1, n - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize().cross(ns[i]).normalize(), k = Math.max(0, 1 - Math.min(s[i], s[n - 1] - s[i]) / 0.35), c = pts[i].clone().addScaledVector(ns[i], off + 0.012 * Math.sin(s[i] * 9 + off * 40) + 0.16 * k * k);
      for (const q of [-1, 1]) { const v = c.clone().addScaledVector(wd, q * w / 2); L.pos.push(v.x, v.y, v.z); L.uv.push(s[i] / P, 0.5 + q * 0.5 * w / TW); }
      if (i) { const a = i0 + 2 * (i - 1); L.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  };
  const wrap = (cx, cz0, hx, hz, y, turns, rise, w) => { // spirale serrée autour d'un profil à coins arrondis
    const pts = [], ns = [], N = Math.round(turns * 36); for (let i = 0; i <= N; i++) { const a = i / 36 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), x = hx * Math.sign(c) * Math.abs(c) ** 0.3, z = hz * Math.sign(s) * Math.abs(s) ** 0.3; pts.push(V(cx + x, y + rise * i / N, cz0 + z)); ns.push(V(x / hx ** 2, 0, z / hz ** 2).normalize()); }
    strip(pts, ns, w);
  };
  const line = (a, b, off, sag = 0.05) => { const pts = [], ns = []; for (let i = 0; i <= 24; i++) { const f = i / 24; pts.push(a.clone().lerp(b, f).add(V(0, -sag * Math.sin(Math.PI * f), 0))); ns.push(V(0, 0, 1)); } strip(pts, ns, TW, off); };
  const cord = (a, b) => { const m = rod(g, M.rubber, 0.012, a.distanceTo(b), 'y', 0, 0, 0, 6); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
  const [title, sub] = { 'Hors service': [tl('HORS SERVICE'), tl('Ne pas utiliser')], 'Hors ligne': [tl('HORS LIGNE'), tl('Imprimante éteinte ou injoignable')] }[why] || [String(why).toUpperCase(), ''];
  const panel = (x, y, z, pw) => {
    const ph = pw * 0.34; box(g, M.black, pw + 0.08, ph + 0.08, 0.03, x, y, z, 0.01);
    plate(g, pw, ph, x, y, z + 0.019, (c, cw, ch) => { c.fillStyle = '#ffd000'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#121212'; c.lineWidth = ch * 0.04; c.strokeRect(ch * 0.06, ch * 0.06, cw - ch * 0.12, ch - ch * 0.12); c.fillStyle = '#121212'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${ch * 0.34}px ${FONT}`; c.fillText(title, cw / 2, ch * 0.36, cw * 0.86); c.font = `400 ${ch * 0.15}px ${FONT}`; c.fillText(sub, cw / 2, ch * 0.64, cw * 0.86); c.font = `600 ${ch * 0.1}px ${FONT}`; c.fillText(name, cw / 2, ch * 0.84); }, 300);
  };
  if (!open || delta) { // caisson : croix en façade (sous l'écran), la bande se replie sur les deux flancs ; ceux d'une delta fuient vers l'arrière (phi)
    const hd = D / 2, top = delta ? H : 0.14 + H, glassy = face === 'verre', phi = delta ? 2 * Math.PI / 3 : Math.PI / 2, rc = delta ? p.t.short / Math.sqrt(3) + 0.07 : 0.27, b = delta ? p.t.front + 0.07 : hd + (glassy ? 0.13 : tools ? 0.22 : 0.09), Lf = delta ? p.t.long / 2 : W / 2 + 0.07 - rc, La = phi * rc, tot = Lf + La + (delta ? p.t.long * 0.6 : D * 0.4), ylo = 0.9, yhi = top - (glassy || tools ? 1.2 : 0.8);
    const at = s => { const g = Math.sign(s), q = Math.abs(s); if (q <= Lf) return [V(g * q, 0, b), V(0, 0, 1)]; if (q <= Lf + La) { const t = (q - Lf) / rc; return [V(g * (Lf + rc * Math.sin(t)), 0, b - rc + rc * Math.cos(t)), V(g * Math.sin(t), 0, Math.cos(t))]; } const d = q - Lf - La, c = Math.cos(phi), n = Math.sin(phi); return [V(g * (Lf + rc * n + d * c), 0, b - rc + rc * c - d * n), V(g * n, 0, c)]; };
    [0, 1].forEach(k => { const pts = [], ns = []; for (let s = -tot; s <= tot + 1e-6; s += 0.1) { const [q, n] = at(s), f = Math.min(1, Math.max(0, (s + Lf) / (2 * Lf))); q.y = (k ? yhi : ylo) + (k ? ylo - yhi : yhi - ylo) * f; pts.push(q); ns.push(n); } strip(pts, ns, TW, k * 0.02); });
    panel(0, (ylo + yhi) / 2, b + 0.05, Math.min(2.4, W * 0.5));
  } else { // série A : tours enroulées, croix tendue entre colonnes (derrière la tête), ceinture sur le plateau
    const xs = mono ? [W * 0.36] : [-cx, cx], lo = 0.95, hi = H - 0.95, hb = bs + 0.06;
    xs.forEach(x => [lo, hi].forEach(y => wrap(x, cz, ...col, y - 0.12, 1.6, 0.25, TW)));
    if (mono) { line(V(xs[0], hi, cz - 0.12), V(-0.75, 0.5, cz - 0.34), 0, 0.03); line(V(xs[0], lo + 0.4, cz - 0.12), V(0.1, 0.5, cz - 0.34), 0.02, 0.03); }
    else { line(V(xs[0], lo, cz - 0.02), V(xs[1], hi, cz - 0.02), 0); line(V(xs[0], hi, cz - 0.02), V(xs[1], lo, cz - 0.02), 0.02); }
    wrap(0, cz + 0.62, hb / 2 + 0.05, hb / 2 + 0.05, 0.6, 1.3, 0.1, 0.2);
    const pw = mono ? 1.3 : Math.min(2.2, W * 0.42), y = H - 0.8, ph = pw * 0.34, px = mono ? -0.35 : -W * 0.17; // à gauche : le câble de la tête passe à droite
    if (mono) { const z = cz + 0.24; panel(px, y, z, pw); [-1, 1].forEach(q => cord(V(xs[0] - 0.19, H - 0.12, cz + 0.2), V(px + q * pw * 0.4, y + ph / 2, z))); }
    else { panel(px, y, cz + 0.24, pw); [-1, 1].forEach(q => cord(V(px + q * pw * 0.3, H - 0.24, cz + 0.2), V(px + q * pw * 0.3, y + ph / 2, cz + 0.24))); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2)); geo.setIndex(L.idx); geo.computeVertexNormals();
  const tex = T.label(256, Math.round(256 * TW / P), (c, cw, ch) => { c.fillStyle = '#ffd000'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#121212'; for (let x = -ch; x < cw; x += cw / 4) { c.beginPath(); c.moveTo(x, ch); c.lineTo(x + ch, 0); c.lineTo(x + ch + cw / 8, 0); c.lineTo(x + cw / 8, ch); c.fill(); } });
  tex.wrapS = THREE.RepeatWrapping; const tape = new THREE.Mesh(geo, phys({ map: tex, roughness: 0.85, side: THREE.DoubleSide })); tape.castShadow = tape.receiveShadow = true; tape.userData.tex = tex; g.add(tape);
  g.traverse(o => { if (o.userData.tex) o.material.color.setScalar(0.7); }); // plus sombre : sous le soleil, le jaune virait au beige
  return g;
}

// « ! » en volume au-dessus de la machine : rouge, erreur d'impression ; orange, alerte
function incident(red) {
  const g = new THREE.Group(), m = g.userData.glow = Object.assign(glow(red ? 0xff0000 : 0xff5a00, 0.8), { roughness: 1, specularIntensity: 0 }), add = (geo, y, mat) => { const q = new THREE.Mesh(geo, mat); q.position.y = y; g.add(q); return q; };
  add(new THREE.CylinderGeometry(0.21, 0.1, 0.85, 32), 0.75, m); add(new THREE.SphereGeometry(0.15, 32, 20), 0.12, m); add(new THREE.SphereGeometry(0.7, 12, 8), 0.6).visible = false; return g; // la sphère cachée agrandit la zone de survol
}

export class Machine {
  // ams : un modèle ou une liste (deux au plus) ; mount : 'cote' ou 'etagere' ; seconds : durée d'une impression complète à l'écran
  constructor({ printer, ams, mount = 'cote', ext = false, pad, seconds = 900, progress = 0.62 }) {
    this.group = new THREE.Group(); this.printer = buildPrinter(printer); this.units = [ams].flat().map(buildAms); this.ams = this.units[0] || {}; this.seconds = seconds; this.progress = progress;
    const p = this.printer, a = this.ams, foot = footprint({ printer, ams: [ams].flat(), mount, ext }); this.group.add(p.group, ...this.units.map(u => u.group)); if (p.lid && a.t?.kind === 'fixe') p.lid.visible = false; // les tubes passent par le dessus
    this.units.forEach((u, k) => { const q = foot.ams[k]; u.on = q.on; if (q.on === 'dessus') u.group.position.copy(p.seat); else u.group.position.set(q.x, q.y, q.z); });
    if (foot.shelf) { // tablette murale au-dessus de l'imprimante, un jour derrière pour les tubes
      const { w, y } = foot.shelf, z = p.t.D / 2 - 1.2, back = -p.t.D / 2 - 0.72; box(this.group, M.oak, w, 0.12, 3.05, 0, y - 0.06, z, 0.03);
      for (const q of [-1, 1]) { const x = q * (w / 2 - 0.35); box(this.group, M.powder, 0.14, 0.1, z + 1.3 - back, x, y - 0.17, (z + 1.3 + back) / 2, 0.02); box(this.group, M.powder, 0.14, 0.9, 0.08, x, y - 0.55, back + 0.04, 0.02); }
    }
    this.slots = this.units.flatMap((u, unit) => u.slots.map((s, tray) => ({ ...s, unit, tray, base: s.base.clone().add(u.group.position) }))); this.pivot = a.pivot; this.leds = this.units.flatMap(u => u.leds);
    this.pad = null; if (pad && p.t.pad) { const g = new THREE.Group(); g.position.set(...p.t.pad); this.group.add(g); this.pad = { ...PADS[pad].build(g), sees: PADS[pad].sees }; } // écran ajouté sur le chapeau
    this.ext = null; this.live = null; this.hs = this.taped = this.mark = ''; this.sign = null;
    if (ext) { // support de bobine externe : au-dessus du portique (série A) ou sur le flanc droit
      const e = holder(printer), at = V(e.x, e.y, e.z), hw = p.t.W / 2, grey = phys({ color: 0x3f4347, roughness: 0.45 }), turn = p.t.spool?.[3] || 0; let feed; // turn : bobine de face, dans le compartiment de la machine
      if (turn) { rod(this.group, grey, 0.22, 0.98, 'z', e.x, e.y, e.z); feed = [V(e.x + 1.1, e.y - 1.2, e.z - 0.4)]; }
      else if (p.t.open) { box(this.group, grey, 0.1, e.y - p.t.H + 0.3, 0.42, e.x + 0.56, (e.y + p.t.H) / 2, e.z, 0.03); box(this.group, grey, 0.9, 0.08, 0.42, e.x + 0.2, p.t.H + 0.03, e.z, 0.03); feed = [V(e.x, p.t.H + 0.3, e.z + 1.15)]; }
      else { box(this.group, grey, 0.08, 0.7, 0.7, hw + 0.05, e.y, e.z, 0.03); box(this.group, grey, 0.5, 0.12, 0.12, hw + 0.25, e.y + 0.75, -p.t.D / 2 + 0.35, 0.03); feed = [V(hw + 0.45, e.y + 0.75, -p.t.D / 2 + 0.35), V(hw + 0.22, p.top - 0.4, -p.t.D / 2 - 0.26)]; }
      if (!turn) rod(this.group, grey, 0.22, 0.98, 'x', e.x + (p.t.open ? 0.06 : 0), e.y, e.z); if (!turn) rod(this.group, grey, 0.29, 0.07, 'x', e.x + (p.t.open ? -0.42 : 0.47), e.y, e.z);
      this.ext = { t: {} }; this.slots.push({ base: at, half: 0, rollers: 0, hub: true, dir: 1, ptfe: 2, feed, unit: 'ext', tray: 0, ext: true, back: !p.t.open, turn, out: turn ? V(0, 0.2, 1.9) : p.t.open ? V(-1.2, 0.5, 0.8) : V(1.4, 0, 0.4) });
    }
    this.loaded = this.slots.map(() => null); // { color, r, body } par emplacement
    this.active = -1; this.wanted = -1; this.reach = 0; this.travel = 0; this.time = 0; this.layer = -1; this.bands = [];
    const teflon = glass(0xe9f1f2, 0.3, 0.2); teflon.side = THREE.FrontSide;
    const line = () => { const m = reg(new THREE.Mesh(new THREE.BufferGeometry(), phys({ roughness: 0.32, clearcoat: 0.2 }))); m.visible = false; this.group.add(m); return m; };
    const sleeve = () => { const m = reg(new THREE.Mesh(new THREE.BufferGeometry(), teflon)); this.group.add(m); return m; };
    this.lines = this.slots.map(line); this.sleeves = (a.direct || a.tools ? a.slots : this.units).map(sleeve); if (ext) { this.extSleeve = sleeve(); this.extSleeve.visible = false; }
    this.map = stripes.clone(); this.map.needsUpdate = true;
    this.part = reg(new THREE.Mesh(new THREE.BufferGeometry(), phys({ vertexColors: true, roughness: 0.36, clearcoat: 0.1, side: THREE.DoubleSide, map: T.strandMap.clone(), normalMap: T.strandNormal.clone(), normalScale: new THREE.Vector2(0.25, 0.25) }))); p.bed.add(this.part); this.part.position.z = p.t.open ? 0 : 0.1; // milieu du plateau dessiné
    this.edge = reg(new THREE.Mesh(new THREE.BufferGeometry(), this.part.material)); this.edge.position.copy(this.part.position); p.bed.add(this.edge); // bord et dessus de la couche en cours
    this.high = Math.max(new THREE.Box3().setFromObject(this.group).max.y, ...this.slots.map(s => s.base.y + (s.hub ? 1 : 2) * R_OUT)); // bobines comprises
    this.head = { x: 0, z: 0 }; this.lap = this.step0 = this.along = 0; this.actual = null; this.wish = 'vase'; this.tint = {}; this.fresh(); this.refresh();
  }
  // points du trajet : bobine, moteur d'avance, tube, tête
  path(i) {
    const s = this.slots[i], a = s.ext ? this.ext : this.units[s.unit], p = this.printer, k = s.back ? -1 : 1, r = this.loaded[i]?.r ?? 0.9, c = s.base.clone(), from = (y, z) => c.clone().add(V(0, y, z).applyAxisAngle(V(0, 1, 0), s.turn || 0)); c.y += axisHeight(s);
    const pts = [from(0, k * r), from(-k * s.dir * r * 0.3, k * (r * 0.96 + 0.02)), ...s.feed.map(f => s.ext ? f.clone() : f.clone().add(a.group.position))];
    if (a.tools && i !== this.active) pts.push(p.docks[s.tool].at.clone().add(V(0, 0.5, 0)), p.docks[s.tool].at.clone());
    else {
      if (s.ext) { if (!p.t.open) pts.push(...p.inlet.slice(1).map(q => q.clone())); } else if (!a.direct && !a.tools) {
        const g = a.group.position, hd = p.t.D / 2;
        if (a.on === 'etagere') pts.push(V(g.x + (a.t.n > 1 ? 0.9 : 0), g.y - 0.25, -hd - 0.4));
        else if (a.on === 'cote' && !p.t.open) pts.push(V((g.x + 1.75) / 2, 1.5, -hd - 0.38));
        pts.push(...p.inlet.slice(a.on === 'cote' && !p.t.open ? 1 : 0).map(q => q.clone()));
      }
      const e = p.mouth(), f = pts.at(-1), m = f.clone().lerp(e, 0.55); m.y = a.tools || s.ext && p.t.open ? Math.max(e.y + 0.45, (f.y + e.y) / 2) : Math.max(p.arch, e.y + (p.t.open ? 0.9 : 0.1));
      pts.push(m, e.clone().add(V(0, 0.22, 0)), e);
    }
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  }
  tube(mesh, curve, a, b, r, seg) { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(new Span(curve, a, b), seg, r, r > 0.03 ? 10 : 6); }
  drawLine(i, curve = this.path(i)) {
    const m = this.lines[i], l = this.loaded[i], n = curve.points.length - 1; m.visible = !!l; if (!l) return;
    // une bobine au repos s'arrête au moteur d'avance ; sur un changeur d'outils, à sa propre tête
    const parked = this.ams.tools && !this.slots[i].ext ? 1 : 2 / n, end = i === this.active ? parked + (1 - parked) * this.reach : parked;
    this.tube(m, curve, 0, end, 0.018, i === this.active ? 150 : 40);
    if (i === this.active) { this.map.repeat.x = m.geometry.parameters.path.getLength() / 0.8; }
  }
  drawSleeve(i, curve = this.path(i)) {
    const s = this.slots[i]; if (s.ext) { this.extSleeve.visible = i === this.active; if (i === this.active) this.tube(this.extSleeve, curve, s.ptfe / (curve.points.length - 1), 1, 0.036, 90); return; }
    const each = this.ams.direct || this.ams.tools, n = curve.points.length - 1;
    // le tube d'un AMS au repos rejoint celui de l'autre à l'entrée de l'imprimante
    const idle = !each && s.unit !== (this.slots[this.active]?.unit ?? 0);
    this.tube(this.sleeves[each ? i : s.unit], curve, s.ptfe / n, idle ? (n - 3) / n : 1, 0.036, 90);
  }
  // tout redessiner : bobine chargée, retirée, ou changement de bobine active
  refresh() {
    this.slots.forEach((_, i) => {
      const m = this.lines[i].material, on = i === this.active; if (this.loaded[i]) m.color.set(this.loaded[i].color);
      if ((m.map !== null) !== on) { m.map = on ? this.map : null; m.needsUpdate = true; }
      this.drawLine(i); if (this.ams.direct || this.ams.tools || this.slots[i].ext) this.drawSleeve(i);
      this.leds[i]?.emissive.set(on && this.loaded[i] ? 0x38e07b : 0xffffff);
    });
    if (!this.ams.direct && !this.ams.tools) this.units.forEach((_, k) => this.drawSleeve(this.slots[this.active]?.unit === k ? this.active : this.slots.findIndex(s => s.unit === k)));
    this.printer.docks.forEach((d, k) => { d.obj.visible = !this.slots.some((s, i) => s.tool === k && i === this.active); });
  }
  start(i) { // déjà en cours d'impression, sans l'animation de chargement
    this.active = this.wanted = i; this.reach = 1; this.bands = [{ y: 0, color: new THREE.Color(this.loaded[i].color) }]; this.layer = -1; this.refresh(); this.grow();
  }
  load(i, spool) {
    const o = this.loaded[i]; if (!o && !spool) return;
    if (o && spool && o.color === spool.color && o.r === spool.r) { o.body = spool.body; return; }
    this.loaded[i] = spool; this.refresh();
  }
  // live : état lu dans HA (ha.js) ou null ; hs : raison de mise hors service, vide si l'imprimante est utilisable
  status(live, hs) {
    const key = JSON.stringify([live, hs]); if (key === this.told) return false; this.told = key; this.live = live;
    const taped = hs === 'Erreur' ? '' : hs, mark = taped ? '' : live?.error ? 'rouge' : live?.alert ? 'orange' : ''; this.hs = hs; // rubalise : injoignable ou hors service ; un incident a son « ! »
    if (mark !== this.mark) { this.mark = mark; if (this.sign) { this.group.remove(this.sign); this.sign.traverse(o => o.geometry?.dispose()); this.sign.userData.glow.dispose(); this.sign = null; } if (mark) { this.group.add(this.sign = incident(mark === 'rouge')); this.sign.position.set(0, this.high + 0.35, 0.4); } }
    if (taped !== this.taped) { this.taped = taped; if (this.tape) { this.group.remove(this.tape); this.tape.traverse(o => { o.geometry?.dispose(); o.userData.tex?.dispose(); }); this.tape = null; } if (taped) this.group.add(this.tape = barrier(this.printer, taped)); }
    if (live && !live.off && live.pct !== null) { const p = Math.max(0.01, Math.min(1, live.pct / 100)); if (p < this.progress - 0.02) { const l = this.loaded[this.active]; this.bands = l ? [{ y: 0, color: new THREE.Color(l.color) }] : []; } this.progress = p; }
    this.layer = -1; this.pose(); this.grow(); return true;
  }
  signal(dt, time) { // porte et « ! » ; vrai tant que la porte bouge
    if (this.sign && !calm) { const k = (1 - Math.cos(time * 2 * Math.PI / (this.mark === 'rouge' ? 1.1 : 1.8))) / 2; this.sign.position.y = this.high + 0.35 + 0.12 * k; this.sign.userData.glow.emissiveIntensity = 0.45 + 0.65 * k; }
    const d = this.printer.door; if (!d) return false; const cur = d.rotation.y, goal = this.live?.door && !this.taped ? -1.75 : 0; if (cur === goal) return false;
    d.rotation.y = calm || Math.abs(goal - cur) < 0.002 ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * 5)); return true;
  }
  feed(i) { this.wanted = i; } // une seule bobine à la fois : l'ancienne se rembobine avant que la suivante sorte
  get piece() { return this.actual || model(this.wish); }
  show(id = 'vase') { if (id === this.wish) return; this.wish = id; if (!this.actual) this.fresh(); } // modèle choisi, affiché tant qu'il n'y a pas de vraie pièce
  setReal(p) { if (p === this.actual) return; this.actual = p; this.tint = {}; this.fresh(); }
  fresh() { // autre pièce sur le plateau
    const p = this.piece, l = this.loaded[this.active], g = new THREE.BufferGeometry(), n = p.pos.length / 3, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[2 * i] = (p.pos[3 * i] + p.pos[3 * i + 2]) * 0.6; uv[2 * i + 1] = p.pos[3 * i + (p.tool && p.nor[3 * i + 1] > 0.9 ? 2 : 1)] * 5.5; }
    g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3), 3, true)); if (p.idx) g.setIndex(new THREE.BufferAttribute(p.idx, 1));
    this.fit = Math.min(1, (this.printer.room || 9) / p.high(p.layers)); this.part.scale.setScalar(this.fit); this.edge.scale.setScalar(this.fit); // plus haute que la course dessinée (P3C, H3C) : réduite
    this.part.geometry.dispose(); this.part.geometry = g; this.bands = l ? [{ y: 0, color: new THREE.Color(l.color) }] : []; this.track = null; this.layer = -1; this.painted = ''; this.pose(); this.grow();
  }
  get at() { const n = this.piece.layers, l = this.actual && this.live?.layer; return Math.max(1, Math.min(n, l ?? Math.round(this.progress * n))); } // couche en cours
  // couleur d'un filament du fichier : la bobine que l'imprimante lui a attribuée, sinon la couleur choisie dans le trancheur
  hue(tool) {
    const p = this.piece, m = this.live?.mapping?.[tool], big = this.units.filter(u => u.t.n > 1).length, unit = !m ? null : m.ams >= 254 ? 'ext' : m.ams < 128 ? m.ams : big + m.ams - 128;
    const s = m ? this.loaded[this.slots.findIndex(s => s.unit === unit && (unit === 'ext' || s.tray === m.tray))] : p.tools.length === 1 ? this.loaded[this.active] : null;
    return this.tint[tool] = s?.color || this.tint[tool] || p.colours[tool] || '#e8e8e4'; // bobine sortie pour être regardée : la pièce garde sa couleur
  }
  paint(y, tool) { return this.actual ? this.cols[tool] : (this.bands.findLast(b => b.y <= y + 1e-6) || this.bands[0])?.color || BLANK; }
  pose() { const h = this.head; this.printer.pose(h.x * this.fit, h.z * this.fit + this.part.position.z, this.piece.high(this.at) * this.fit); }
  grow() { // la pièce garde la couleur de chaque couche déjà posée
    const p = this.piece; if (this.actual) { this.cols = {}; for (const t of p.tools) this.cols[t] = new THREE.Color(this.hue(t)); }
    const look = JSON.stringify(this.actual ? p.tools.map(t => this.tint[t]) : this.bands.map(b => [b.y, b.color.getHex()])), l = this.at; if (l === this.layer && look === this.painted) return; const g = this.part.geometry;
    if (look !== this.painted) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) { const q = this.paint(p.pos[3 * i + 1], p.tool?.[i]); c.setXYZ(i, q.r, q.g, q.b); } c.needsUpdate = true; this.painted = look; }
    this.layer = l; g.setDrawRange(0, p.count(l));
    const s = p.slice(l), y = p.high(l), col = [], uv = [], add = q => col.push(q.r, q.g, q.b), top = p.open ? { pts: [], tools: [] } : lid(s.loops), pos = s.pos, nor = s.nor;
    for (let i = 0; i < pos.length; i += 3) { add(this.paint(pos[i + 1])); uv.push((pos[i] + pos[i + 2]) * 0.6, pos[i + 1] * 5.5); }
    for (let i = 0; i < top.pts.length; i += 2) { pos.push(top.pts[i], y + 0.0006, top.pts[i + 1]); nor.push(0, 1, 0); add(this.paint(y, top.tools[Math.floor(i / 6)])); uv.push(top.pts[i] * 0.6, top.pts[i + 1] * 5.5); }
    this.edge.geometry.dispose(); const e = this.edge.geometry = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) e.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); this.edge.visible = pos.length > 0;
    this.track = s.loops.map(q => q.p).filter(q => q.length > 3); this.lap = Math.min(this.lap, Math.max(0, this.track.length - 1)); drawScreen(this);
  }
  trace(dt) { // la buse suit le contour de la couche en cours
    const t = this.track; if (!t?.length) return; let d = dt * 1.6, p = t[this.lap % t.length], n = p.length / 2;
    for (let i = 0; i < 400 && d > 0; i++) { const a = this.step0 % n, b = (a + 1) % n, L = Math.hypot(p[2 * b] - p[2 * a], p[2 * b + 1] - p[2 * a + 1]), left = L * (1 - this.along); if (d < left) { this.along += d / L; d = 0; } else { d -= left; this.along = 0; if (++this.step0 >= n) { this.step0 = 0; this.lap = (this.lap + 1) % t.length; p = t[this.lap]; n = p.length / 2; } } }
    const a = this.step0 % n, b = (a + 1) % n, k = 1 - Math.exp(-dt * 16), x = p[2 * a] + (p[2 * b] - p[2 * a]) * this.along, z = p[2 * a + 1] + (p[2 * b + 1] - p[2 * a + 1]) * this.along; this.head.x += (x - this.head.x) * k; this.head.z += (z - this.head.z) * k;
  }
  // vrai tant que quelque chose bouge
  step(dt, printing = !this.hs && (!this.live || this.live.running)) {
    let v = 0; const len = 9;
    if (this.wanted !== this.active) {
      if (this.active >= 0 && this.reach > 0 && this.loaded[this.active]) { this.reach = calm ? 0 : Math.max(0, this.reach - dt / 1.1); v = -len / 1.1; }
      else { this.active = this.wanted; this.reach = calm ? 1 : 0; this.layer = -1; this.refresh(); return true; }
    } else if (this.active >= 0 && this.loaded[this.active]) {
      if (this.reach < 1) { this.reach = Math.min(1, this.reach + dt / 1.4); v = len / 1.4; }
      else if (printing) {
        v = FEED; this.time += dt; if (!this.live) this.progress += dt / this.seconds;
        if (this.progress > 1) { this.progress = 0.02; this.bands = []; }
        const color = new THREE.Color(this.loaded[this.active].color); if (!this.bands.at(-1)?.color.equals(color)) { this.bands.push({ y: this.bands.length ? this.piece.high(this.at) : 0, color }); this.layer = -1; }
        this.trace(dt); this.pose(); this.grow();
      }
    }
    if (!v || this.active < 0) return false;
    const l = this.loaded[this.active], c = this.path(this.active);
    l.body.rotation.x += this.slots[this.active].dir * v * dt / l.r; this.map.offset.x -= v * dt / 0.8;
    this.drawLine(this.active, c);
    if (this.ams.direct) this.slots.forEach((_, i) => this.drawSleeve(i)); else this.drawSleeve(this.active, c); // les tubes suivent la tête
    return true;
  }
}
