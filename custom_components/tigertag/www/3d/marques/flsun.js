// Imprimantes delta FLSun : trois tours, six bras, plateau rond fixe. Aspect relevé sur les photos officielles, cotes et sources : CATALOGUE.md.
import * as THREE from 'three';
import { M, phys, glow, reg, box, rod, extr, plate, cut } from '../parts.js';
import { V, metal, paint, mesh, frame, door, screen, toolhead } from './base.js';

// Vue de dessus : un triangle aux coins coupés, grand côté devant. short : largeur d'un coin ; long : grand côté ; front : z de la façade ; zc : z du centre du plateau
const R3 = Math.sqrt(3), CORNERS = [Math.PI / 3, -Math.PI / 3, Math.PI], SIDES = [0, 2 * Math.PI / 3, -2 * Math.PI / 3];
const make = t => {
  const long = t.W - t.short, s = long + 2 * t.short, dl = s / (2 * R3), dc = s / R3 - t.short * R3 / 2, zc = t.front - dl; // dl, dc : distance du centre à un grand côté, à un coin
  return { spool: [0, t.H + 1.28, zc - 0.8], ...t, long, dl, dc, zc, open: true, delta: true, solo: true, ams: [] };
};
// bed : rayon du plateau ; spool : axe de la bobine externe [x, y, z, rotation]
export const FLSUN = {
  s1:   make({ name: 'S1', W: 5.50, D: 5.95, H: 10.30, short: 1.5, front: 2.15, bed: 1.62, spool: [0, 8.45, 1.6, Math.PI / 2] }),
  t1:   make({ name: 'T1', W: 4.36, D: 4.90, H: 8.36, short: 1.1, front: 1.60, bed: 1.33 }),
  v400: make({ name: 'V400', W: 5.00, D: 4.33, H: 9.40, short: 1.1, front: 2.16, bed: 1.52 }),
  sr:   make({ name: 'Super Racer (SR)', W: 4.40, D: 3.90, H: 8.06, short: 1.1, front: 1.90, bed: 1.32, pad: [0, 8.06, 1.3] }), // pad : place d'un écran ajouté, devant la bobine
  qqs:  make({ name: 'QQ-S Pro', W: 3.80, D: 3.30, H: 7.80, short: 0.9, front: 1.65, bed: 1.28 }),
  q5:   make({ name: 'Q5', W: 3.00, D: 2.60, H: 5.20, short: 0.7, front: 1.30, bed: 1.0 }),
};

// lettres larges à angles droits, comme sur les machines
const LOGO = color => (c, w, h) => {
  const L = [[[[1, 0], [0, 0], [0, 1]], [[0, 0.52], [0.8, 0.52]]], [[[0, 0], [0, 1], [1, 1]]], [[[1, 0], [0, 0], [0, 0.5], [1, 0.5], [1, 1], [0, 1]]], [[[0, 0], [0, 1], [1, 1], [1, 0]]], [[[0, 1], [0, 0], [1, 1], [1, 0]]]];
  const e = h * 0.23, k = (w - e) * 0.135; c.strokeStyle = color; c.lineWidth = e; c.lineJoin = 'miter';
  L.forEach((q, i) => q.forEach(p => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(e / 2 + i * (w - e - k) / 4 + x * k, e / 2 + y * (h - e))); c.stroke(); }));
};
const logo = (p, w, x, y, z, color = '#eceeef') => cut(p, w, w * 0.17, x, y, z, LOGO(color), 320);
const DOTS = (c, w, h) => { c.fillStyle = '#050505'; const s = h / 6; for (let y = 0; y < 6; y++) for (let x = 0; x < w / s; x++) { c.beginPath(); c.arc((x + 0.5) * s, (y + 0.5) * s, s * 0.27, 0, 7); c.fill(); } };

// groupe tourné vers un coin ou un grand côté : +z vers l'extérieur, origine au centre du plateau
const facing = (p, t, a) => { const g = new THREE.Group(); g.position.z = t.zc; g.rotation.y = a; p.add(g); return g; };
// dalle de la forme de la machine, retirée de e sur tout le tour
function slab(p, mat, t, y, h, { e = 0, r = 0.12, bevel = 0.03 } = {}) {
  const k = (e + bevel) * 2 / R3, l = (t.long - k) / 2, s = t.short - k, w = l + s / 2, f = t.dl - e - bevel, b = t.dc - e - bevel, q = [[-l, f], [l, f], [w, f - s * R3 / 2], [s / 2, -b], [-s / 2, -b], [-w, f - s * R3 / 2]].map(([x, z]) => new THREE.Vector2(x, -z));
  const o = new THREE.Shape(); q.forEach((c, i) => { const a = q.at(i - 1), n = q[(i + 1) % 6], to = v => c.clone().add(v.clone().sub(c).setLength(r)), u = to(a), v = to(n); i ? o.lineTo(u.x, u.y) : o.moveTo(u.x, u.y); o.quadraticCurveTo(c.x, c.y, v.x, v.y); }); o.closePath();
  const m = extr(p, mat, o, h - 2 * bevel, 0, y + bevel, t.zc, bevel); m.rotation.x = -Math.PI / 2; return m;
}
// montant de coin : face extérieure arrondie de r, retours de lap le long des grands côtés ; slope : épaules inclinées en haut et en bas
function corner(p, mat, t, { y0, y1, lap = 0.5, r = 0.1, slope = 0 }) {
  const ring = (y, k) => { // k : recul de la face
    const x = t.short / 2 + k / R3, end = [t.short / 2 + lap / 2, -lap * R3 / 2], c = [x, -k], d = Math.hypot(end[0] - x, end[1] + k), a = [x + (end[0] - x) * r / d, -k + (end[1] + k) * r / d], b = [x - r, -k], half = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8, v = 1 - u; half.push([0, 1].map(j => v * v * a[j] + 2 * u * v * c[j] + u * u * b[j])); }
    const right = [end, ...half]; return [...right.map(q => [-q[0], y, q[1] + t.dc]), ...right.reverse().map(q => [q[0], y, q[1] + t.dc])];
  };
  const rings = slope ? [ring(y0, slope * 0.8), ring(y0 + slope, 0), ring(y1 - slope, 0), ring(y1, slope * 0.8)] : [ring(y0, 0), ring(y1, 0)], out = [];
  for (let k = 1; k < rings.length; k++) rings[k].forEach((_, i) => { const a = rings[k - 1], b = rings[k], j = (i + 1) % a.length; out.push(a[i], a[j], b[j], a[i], b[j], b[i]); });
  const lo = rings[0], hi = rings.at(-1); for (let i = 1; i < lo.length - 1; i++) out.push(hi[0], hi[i], hi[i + 1], lo[0], lo[i + 1], lo[i]);
  return mesh(p, mat, out);
}

// Mécanique : chaque chariot monte de ce qu'il faut pour que ses deux bras, de longueur fixe L, tiennent la tête en place.
// y : dessus du plateau ; R : distance du centre aux rotules des chariots ; low, high : bouts des rails
function motion(p, t, { y, R, L, low, high, head, sheet, arm = M.black, hose = [0.05, M.rubber], rail = M.steel, ring = M.alu }) {
  const re = 0.36, bed = new THREE.Group(), eff = new THREE.Group(); bed.position.set(0, y, t.zc); p.add(bed, eff);
  rod(bed, sheet, t.bed, 0.03, 'y', 0, -0.015, 0, 96); rod(bed, M.black, t.bed + 0.05, 0.1, 'y', 0, -0.08, 0, 96);
  const h = toolhead(eff, head); h.position.z = -0.1; rod(eff, ring, 0.33, 0.06, 'y', 0, -0.3, 0, 40);
  const towers = CORNERS.map(a => {
    const g = facing(p, t, a), car = new THREE.Group(); g.add(car); box(g, rail, 0.13, high - low, 0.08, 0, (low + high) / 2, R + 0.28, 0);
    box(car, M.black, 0.5, 0.42, 0.16, 0, 0.06, R + 0.16, 0.03); rod(car, ring, 0.05, 0.52, 'x', 0, 0, R, 16);
    const e = facing(eff, { zc: 0 }, a); box(e, ring, 0.52, 0.07, 0.12, 0, -0.3, re - 0.03, 0.02);
    const bars = [-1, 1].map(q => { const m = rod(p, arm, 0.034, L, 'y', 0, 0, 0, 12); for (const k of [-1, 1]) rod(m, ring, 0.05, 0.2, 'y', 0, k * (L / 2 - 0.1), 0, 12); return { m, q }; });
    return { car, bars, dx: Math.sin(a), dz: Math.cos(a) };
  });
  const tube = reg(new THREE.Mesh(new THREE.BufferGeometry(), hose[1])); p.add(tube);
  const mouth = () => V(eff.position.x, eff.position.y + h.userData.top, eff.position.z), up = V(0, 1, 0), a = V(0, 0, 0), b = V(0, 0, 0);
  return {
    top: t.H, bed, docks: [], seat: null, inlet: [], arch: t.H + 1, mouth, room: high - 0.6 - y - Math.sqrt(L * L - (R - re - 0.5) ** 2), // course avant que les chariots touchent le haut
    pose(x, z, k) {
      const ey = y + k + 0.6; eff.position.set(x, ey, t.zc + z);
      for (const { car, bars, dx, dz } of towers) {
        const hx = dx * (R - re) - x, hz = dz * (R - re) - z, v = Math.sqrt(Math.max(0.3, L * L - hx * hx - hz * hz)); car.position.y = ey - 0.3 + v;
        for (const { m, q } of bars) { a.set(x + dx * re + dz * q * 0.22, ey - 0.3, t.zc + z + dz * re - dx * q * 0.22); b.set(hx, v, hz); m.position.copy(a).addScaledVector(b, 0.5); m.quaternion.setFromUnitVectors(up, b.normalize()); }
      }
      const m = mouth().add(V(0.08, -0.04, -0.12)), e = V(0.1, high, t.zc - 0.5), d = Math.max(0.3, e.y - m.y); tube.geometry.dispose();
      tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([m, m.clone().add(V(0, d * 0.15, -0.02)), m.clone().lerp(e, 0.5).add(V(0.5 / (0.6 + d * 0.3), 0, 0)), e.clone().add(V(0, -d * 0.12, 0)), e]), 48, hose[0], 10);
    },
  };
}
const feet = (p, t, h) => { for (const a of CORNERS) rod(facing(p, t, a), M.rubber, 0.16, h, 'y', 0, h / 2, t.dc - 0.35); };
const PEI = metal(0x6f5a35, 0.35, 0.62), LATTICE = phys({ color: 0x121315, roughness: 0.16, clearcoat: 0.6 });
const DUCT = phys({ color: 0x9a9c9c, roughness: 0.55 });
const FACE = (c, w, h) => { c.save(); c.translate(w * 0.1, h * 0.12); LOGO('#d9dcde')(c, w * 0.8, h * 0.15); c.restore(); c.strokeStyle = '#3b3e41'; c.lineWidth = w * 0.03; for (let i = 1; i < 5; i++) { c.beginPath(); c.arc(w / 2, h * 0.62, w * 0.075 * i, 0, 7); c.stroke(); } };

// ── Machines fermées ──────────────────────────────────────────────────────────
const lamp = (g, x, y, z, k, far) => { const l = new THREE.PointLight(0xeef4ff, k, far, 1.7); l.position.set(x, y, z); g.add(l); };

FLSUN.s1.build = (t, g) => { // colonne noire arrondie, liseré argent, compartiment à bobine en haut, console sous la porte
  const { H, long, front } = t, y0 = 0.15, h = H - y0, cy = y0 + h / 2, black = metal(0x17181a, 0.45, 0.4), silver = metal(0xc3c6c8, 0.8, 0.32), grey = metal(0x85888a, 0.6, 0.5), z = front - 0.1;
  feet(g, t, y0 + 0.05); slab(g, black, t, y0, 0.2, { e: 0.35, r: 0.4 }); slab(g, black, t, H - 0.16, 0.14, { e: 0.28, r: 0.4 }); slab(g, black, t, H - 0.6, 0.45, { e: 0.17, r: 0.4 }); /* bouche les coins arrondis des flancs */ slab(g, M.inner, t, y0 + 0.2, 0.9, { e: 0.14, r: 0.3 });
  for (const a of CORNERS) corner(facing(g, t, a), black, t, { y0, y1: H - 0.02, lap: 0.42, r: 0.4, slope: 0.34 });
  frame(g, silver, { w: long, h, r: 0.55, hole: [long - 0.14, h - 0.14, 0.48, 0, 0], depth: 0.32, z: front - 0.32, y: cy, bevel: 0.04 });
  for (const a of SIDES.slice(1)) { // flancs en tôle : poignée, ventilation, grille d'aération
    const s = facing(g, t, a); frame(s, grey, { w: long - 0.06, h: h - 0.06, r: 0.55, depth: 0.1, z: t.dl - 0.12, y: cy, bevel: 0.03 });
    box(s, M.black, 0.62, 0.36, 0.05, 0, H * 0.63, t.dl, 0.05); box(s, M.gloss, 0.44, 0.16, 0.03, 0, H * 0.64, t.dl + 0.02, 0.03);
    cut(s, 0.66, 0.66, 0, H * 0.79, t.dl - 0.012, DOTS, 160); cut(s, long - 0.9, 0.66, 0, 1.25, t.dl - 0.012, DOTS, 120);
  }
  const W = long - 0.16, strip = 6.7, low = 1.26; // bandeau argent entre les deux portes, haut de la console
  box(g, silver, W + 0.1, 0.78, 0.12, 0, strip, front - 0.04, 0.02); logo(g, 1.42, 0, strip, front + 0.022, '#6d7073');
  const pane = (a, b, r0, r1) => { const m = (a + b) / 2, s = new THREE.Shape(), w = W / 2, k = (b - a) / 2; s.moveTo(-w + r0, -k); s.lineTo(w - r0, -k); s.quadraticCurveTo(w, -k, w, -k + r0); s.lineTo(w, k - r1); s.quadraticCurveTo(w, k, w - r1, k); s.lineTo(-w + r1, k); s.quadraticCurveTo(-w, k, -w, k - r1); s.lineTo(-w, -k + r0); s.quadraticCurveTo(-w, -k, -w + r0, -k); return [s, m]; };
  const smoked = phys({ color: 0x0b0c0d, transparent: true, opacity: 0.4, roughness: 0.03, depthWrite: false, side: THREE.DoubleSide });
  for (const [a, b, r1] of [[low, strip - 0.39, 0.02], [strip + 0.39, H - 0.09, 0.48]]) {
    const [s, m] = pane(a, b, 0.02, r1); extr(g, smoked, s, 0.02, 0, m, z, 0); box(g, silver, 0.1, b - a > 4 ? 0.56 : 0.38, 0.12, W / 2 - 0.42, m - (b - a > 4 ? 0.1 : 0), front + 0.02, 0.03);
    for (const y of [a + 0.7, b - 0.7]) box(g, M.black, 0.2, 0.26, 0.05, -W / 2 + 0.12, y, z + 0.03, 0.02);
  }
  const [cs, cm] = pane(y0 + 0.07, low, 0.46, 0.02); extr(g, M.gloss, cs, 0.12, 0, cm, front - 0.09, 0.01);
  const shown = screen(g, { x: 0, y: cm + 0.03, z: front + 0.03, k: 1.12, w: 1.36, h: 0.8, d: 0.04 });
  plate(g, 0.16, 0.6, -1.3, cm + 0.02, front + 0.046, (c, w, h) => { c.fillStyle = '#070708'; c.fillRect(0, 0, w, h); c.fillStyle = '#e4e7e8'; for (let i = 0; i < 9; i++) c.fillRect(0, h * i / 9, w, h * 0.07); }, 200);
  rod(g, M.alu, 0.05, 0.03, 'z', 1.28, cm - 0.2, front + 0.05, 24);
  // compartiment à bobine, devant les tours
  box(g, M.inner, W - 0.1, H - strip - 0.4, 0.05, 0, (H + strip) / 2, 1.0, 0); box(g, M.inner, W - 0.1, 0.06, 1.0, 0, strip + 0.36, 1.5, 0);
  for (const q of [-1, 1]) box(g, glow(0xf4f8ff, 8, true), 0.04, 4.2, 0.04, q * 1.62, 3.9, 1.45, 0);
  lamp(g, 0, 5.6, front - 0.6, 20, 5.5); lamp(g, 0.9, H - 0.7, front - 0.35, 5, 3);
  return Object.assign(motion(g, t, { y: 1.42, R: 2.0, L: 3.7, low: 1.2, high: H - 0.5, sheet: PEI, arm: metal(0x2a2c2f, 0.5, 0.35), hose: [0.08, DUCT], ring: M.black, head: { w: 0.5, h: 0.86, d: 0.5, y: 0.1, r: 0.1, mat: M.black, draw: FACE } }), { screen: shown });
};

FLSUN.t1.build = (t, g) => { // cadre noir à pans coupés, vitré sur trois faces, écran incliné devant
  const { H, long, front } = t, y0 = 0.18, h = H - y0, cy = y0 + h / 2, black = metal(0x232527, 0.4, 0.5), dark = metal(0x36393b, 0.4, 0.5);
  feet(g, t, y0 + 0.05); slab(g, black, t, y0, 0.55, { e: 0.12, r: 0.1 }); slab(g, black, t, H - 0.5, 0.48, { e: 0.3, r: 0.1 });
  for (const a of CORNERS) { const c = facing(g, t, a); corner(c, dark, t, { y0, y1: H - 0.02, lap: 0.32, r: 0.04, slope: 0.3 }); for (const y of [y0 + 0.5, H - 0.52]) for (const q of [-1, 1]) rod(c, M.gloss, 0.03, 0.02, 'z', q * 0.36, y, t.dc, 12); }
  for (const a of SIDES) {
    const s = facing(g, t, a), w = long - 0.3, k = h - 0.3; frame(s, black, { w: long, h, r: 0.46, hole: [w, k, 0.32, 0, 0], depth: 0.26, z: t.dl - 0.25, y: cy, bevel: 0.07 });
    door(s, { w: w - 0.02, h: k - 0.02, r: 0.3, y: cy, z: t.dl - 0.07, rim: 0.07, foot: 0.42, tint: 0.3 });
    if (a) { box(s, black, w, 0.3, 0.05, 0, H * 0.54, t.dl - 0.1, 0.01); continue; }
    box(s, M.gloss, w - 0.08, 0.32, 0.03, 0, H - 0.36, t.dl - 0.04, 0.02); logo(s, 0.98, 0, H - 0.36, t.dl - 0.022);
    box(s, M.alu, 0.13, 0.52, 0.14, w / 2 - 0.13, H * 0.54, t.dl + 0.03, 0.04); for (const y of [H * 0.27, H * 0.76]) box(s, M.black, 0.2, 0.24, 0.06, -w / 2 + 0.1, y, t.dl - 0.02, 0.02);
  }
  const shown = screen(g, { x: 0, y: 0.5, z: front + 0.3, tilt: -0.3, k: 0.86 }); box(g, M.black, 0.5, 0.2, 0.4, 0, 0.3, front + 0.1, 0.03);
  for (const q of [-1, 1]) box(g, glow(0xf4f8ff, 6, true), 0.04, 4.6, 0.04, q * 1.3, 4.6, front - 0.4, 0);
  lamp(g, 0, H - 1.6, front - 0.6, 14, 5);
  return Object.assign(motion(g, t, { y: 0.98, R: 1.53, L: 2.95, low: 0.75, high: H - 0.55, sheet: PEI, arm: metal(0x2a2c2f, 0.5, 0.35), hose: [0.07, DUCT], ring: M.black, head: { w: 0.5, h: 0.74, d: 0.46, y: 0.06, r: 0.1, mat: M.black, draw: FACE } }), { screen: shown });
};

// ── Machines ouvertes ─────────────────────────────────────────────────────────
// trois profilés arrondis entre un socle et un chapeau ajouré
function pillars(g, t, { base, cap, mat }) {
  const { H } = t; feet(g, t, 0.06);
  slab(g, mat, t, 0.06, base - 0.06, { e: 0.1, r: 0.06 }); slab(g, mat, t, H - cap, cap - 0.02, { e: 0.1, r: 0.06 });
  for (const a of CORNERS) { const c = facing(g, t, a); corner(c, mat, t, { y0: 0.04, y1: H, lap: 0.52, r: 0.28 }); for (const q of [-1, 1]) { const m = box(c, M.gloss, 0.04, H - 0.05, 0.03, q * (t.short / 2 + 0.13), H / 2 + 0.02, t.dc - 0.21, 0); m.rotation.y = q * Math.PI / 3; } }
}

FLSUN.v400.build = (t, g) => { // profilés noirs, logo bleu, écran tactile posé devant
  const { H, front } = t, mat = metal(0x232527, 0.55, 0.42), base = 0.82, cap = 0.66; pillars(g, t, { base, cap, mat });
  logo(g, 1.24, 0, H - 0.33, front - 0.092, '#8fdde6'); for (const a of SIDES.slice(1)) cut(facing(g, t, a), 2.4, 0.4, 0, 0.42, t.dl - 0.092, DOTS, 160);
  const shown = screen(g, { x: -0.62, y: 0.58, z: front + 0.04, tilt: -0.22, k: 1.4, mat: M.black, d: 0.12 });
  return Object.assign(motion(g, t, { y: 0.98, R: 1.85, L: 3.35, low: base, high: H - cap, sheet: metal(0xa08c62, 0.3, 0.7), arm: metal(0x2a2c2f, 0.5, 0.35), rail: metal(0x55585b, 0.9, 0.3), head: { w: 0.42, h: 0.6, d: 0.42, y: 0.0, r: 0.08, mat: M.black, fan: [0.04, 0.13] } }), { screen: shown });
};

FLSUN.sr.build = (t, g) => { // comme la V400, plateau noir, écran accroché au montant de droite, extrudeur suspendu
  const { H, front } = t, mat = metal(0x1c1d22, 0.55, 0.4), base = 0.72, cap = 0.68; pillars(g, t, { base, cap, mat });
  logo(g, 1.0, 0.1, H - 0.34, front - 0.092); for (const a of SIDES.slice(1)) cut(facing(g, t, a), 2.3, 0.4, 0, H - 0.34, t.dl - 0.092, DOTS, 160);
  box(g, M.gloss, 0.86, 0.1, 0.04, -0.55, 0.3, front - 0.1, 0.02);
  box(g, M.black, 0.12, 1.1, 0.12, 1.0, H - cap - 0.5, 0.15, 0.02); box(g, M.black, 0.5, 0.42, 0.42, 1.0, H - cap - 1.15, 0.2, 0.04); // extrudeur
  const x = 1.62, y = 5.0, shown = screen(g, { x, y, z: front + 0.1, k: 1, w: 0.7, h: 1.05, d: 0.14, mat: M.black });
  cut(g, 0.5, 0.08, x, y - 0.4, front + 0.183, (c, w, h) => { c.fillStyle = '#dfe2e4'; c.font = `600 ${h * 0.95}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Super Racer', w / 2, h * 0.55); }, 500);
  return Object.assign(motion(g, t, { y: 0.9, R: 1.5, L: 2.9, low: base, high: H - cap, sheet: LATTICE, head: { w: 0.4, h: 0.56, d: 0.4, y: 0.0, r: 0.08, mat: M.black, fan: [0.02, 0.13] }, hose: [0.035, M.white] }), { screen: shown });
};

FLSUN.qqs.build = (t, g) => { // tôle noire d'un seul tenant, écran dans le socle, deux tiges par tour
  const { H, front } = t, mat = metal(0x1e1f21, 0.35, 0.55), base = 0.72, cap = 0.56; feet(g, t, 0.08);
  slab(g, mat, t, 0.08, base - 0.08, { r: 0.28 }); slab(g, mat, t, H - cap, cap, { r: 0.28 });
  for (const a of CORNERS) {
    const c = facing(g, t, a); corner(c, mat, t, { y0: base - 0.04, y1: H - cap + 0.04, lap: 0.32, r: 0.28 });
    for (const q of [-1, 1]) rod(c, M.steel, 0.045, H - cap - base, 'y', q * 0.2, (H - cap + base) / 2, 1.5);
  }
  logo(g, 1.12, 0.12, H - 0.28, front + 0.004); for (const x of [-1.18, 1.18]) for (const y of [base - 0.08, H - cap + 0.08]) rod(g, M.alu, 0.035, 0.02, 'z', x, y, front, 16);
  const shown = screen(g, { x: 0, y: 0.42, z: front - 0.03, k: 0.62 });
  return Object.assign(motion(g, t, { y: 0.92, R: 1.3, L: 2.66, low: base, high: H - cap, sheet: LATTICE, rail: M.black, head: { w: 0.4, h: 0.5, d: 0.4, y: -0.02, r: 0.08, mat: M.black, fan: [0, 0.12] } }), { screen: shown });
};

FLSUN.q5.build = (t, g) => { // chapeau épais avec l'écran, trois fins profilés à liseré jaune, socle plat
  const { H, front } = t, mat = metal(0x1c1d1f, 0.35, 0.5), cap = 0.76, yellow = paint(0xe0a81c, 0.5); feet(g, t, 0.06);
  slab(g, mat, t, 0.06, 0.09, { r: 0.2, bevel: 0.015 }); slab(g, mat, t, H - cap, cap, { r: 0.24 });
  for (const a of CORNERS) {
    const c = facing(g, t, a), z = t.dc - 0.24; box(c, M.black, 0.2, H - cap - 0.15, 0.4, 0, (H - cap + 0.15) / 2, z, 0.01); box(c, yellow, 0.06, H - cap - 1.0, 0.02, 0, (H - cap) / 2, z + 0.2, 0);
    box(c, mat, 0.52, 0.56, 0.46, 0, H - cap - 0.28, z + 0.01, 0.04); box(c, mat, 0.4, 0.34, 0.44, 0, 0.3, z + 0.01, 0.04);
  }
  logo(g, 0.46, 0.9, H - 0.17, front + 0.004); const shown = screen(g, { x: 0, y: H - 0.38, z: front - 0.03, k: 0.6 });
  return Object.assign(motion(g, t, { y: 0.29, R: 1.05, L: 1.9, low: 0.15, high: H - cap, sheet: LATTICE, rail: M.black, head: { w: 0.38, h: 0.5, d: 0.38, y: -0.02, r: 0.05, mat: M.black, fan: [0, 0.12] } }), { screen: shown });
};
