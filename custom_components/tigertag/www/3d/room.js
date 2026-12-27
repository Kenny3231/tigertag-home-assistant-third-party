// Atelier : pièce, établi, racks, imprimante et AMS. 1 unité = 100 mm.
import * as THREE from 'three';
import * as T from './textures.js';
import { buildBlock } from './cales.js';
import { M, phys, rep, box, rod, extr, cable, glassMeshes } from './parts.js';
import { GEAR, buildGear } from './gear.js';
import { drawn } from './textes.js';
import { PRINTERS } from './printers.js';
import { buildRack } from './racks.js';
import { Machine } from './machine.js';
import { WORLDS, SIGN_AT } from './worlds.js';
import { buildSign, prefs } from './squad.js';
import { plan, DESK, site, ledOf, hasBoard, BOARD_Y } from './layout.js';
import { strip } from './lumieres.js';
import { tl } from './i18n.js';

export const scene = new THREE.Scene();
export const slots = []; // { id, label, zone, base (point d'appui), half (demi-écart des barres), out (décalage de présentation), locked }
export const pivots = {}; // zone -> { obj, axis, open }

// ── Pièce ───────────────────────────────────────────────────────────────────
const WALL = phys({}); // provisoire : setWorld pose les vraies matières
const plane = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; scene.add(m); return m; };
// mur du fond et sol s'arrêtent au mur gauche : dehors, il n'y a que le ciel
const back = plane(131, 60, WALL, 51.3, 30, -4, 0, 0);
let left;
{ // mur gauche percé d'une baie à trois vantaux : c'est elle qui découpe le soleil
  const w = new THREE.Shape([[-56, 0], [4, 0], [4, 30], [-56, 30]].map(p => new THREE.Vector2(...p)));
  const fr = new THREE.Group(); fr.position.x = -14.35; scene.add(fr);
  for (let i = 0; i < 3; i++) {
    const z0 = 5 + i * 8, h = new THREE.Path([[-z0 - 7.6, 8.5], [-z0, 8.5], [-z0, 25], [-z0 - 7.6, 25]].map(p => new THREE.Vector2(...p))); w.holes.push(h);
    for (const [ww, hh, y, z] of [[0.3, 16.5, 16.75, z0 + 0.15], [0.3, 16.5, 16.75, z0 + 7.45], [7.6, 0.3, 8.65, z0 + 3.8], [7.6, 0.3, 24.85, z0 + 3.8], [7.6, 0.22, 19.2, z0 + 3.8]]) box(fr, M.white, 0.35, hh, ww, 0, y, z, 0.04);
  }
  const m = left = extr(scene, WALL, w, 0.7, -14.7, 0, 0, 0); m.rotation.y = Math.PI / 2;
  box(scene, M.white, 1.2, 0.14, 24.4, -13.9, 8.42, 16.8, 0.04);
}
const high = plane(60, 30, WALL, -14, 45, 26, 0, Math.PI / 2); // haut du mur gauche, vu de loin ; il ne coupe pas le soleil
const ground = plane(131, 60, WALL, 51.3, 0, 26, -Math.PI / 2, 0);
// ── Objets déplaçables : chacun a son groupe et sa place (rest) ; il y glisse au lieu d'y sauter ──
const Y = new THREE.Vector3(0, 1, 0), rad = o => (o.turn || 0) * Math.PI / 180;
const facing = (out, a) => { const v = out.clone().applyAxisAngle(Y, a); if (v.z < 0 && out.z > 0) v.z = -v.z; return v; }; // une bobine se présente vers la pièce, jamais dans le mur
export const things = new Map(); // id -> { id, kind, group, rest, goal }
const seat = (id, kind, group, x, y, z) => { const t = things.get(id), rest = new THREE.Vector3(x, y, z), shown = t?.kind === kind ? t.group.position.clone() : null; group.userData.thing = id; group.position.copy(rest); group.updateMatrixWorld(true); things.set(id, { id, kind, group, rest, goal: rest, shown, live: true }); };
// place les objets selon p sans rien reconstruire : aperçu pendant un déplacement
export function preview(p) { const to = (id, x, y, z) => { const t = things.get(id); if (t) t.goal = new THREE.Vector3(x, y, z); }; p.furniture.forEach(f => to(f.id, f.x, 0, 0)); p.printers.forEach(q => to(q.id, q.x, q.y, q.z)); p.racks.forEach(q => to(q.id, q.x, q.y, q.z)); p.gear.forEach(o => to(o.id, o.x, o.y ?? DESK, o.on === 'mur' ? -4 : o.z)); to('sign', p.signX, p.signY, SIGN_AT[2]); to('board', p.boardX, p.boardY, -4); to('decor', p.shift, 0, 0); }
export function glide(dt) { // vrai tant que quelque chose bouge
  let on = false; const k = 1 - Math.exp(-dt * 16);
  for (const t of things.values()) { const d = t.group.position.distanceTo(t.goal); if (d > 0) { if (d < 0.004) t.group.position.copy(t.goal); else t.group.position.lerp(t.goal, k); on = true; } }
  for (const g of gear.values()) if (g.wire) { const t = things.get(g.o.id); g.wire.visible = t.group.position.distanceToSquared(t.rest) < 1e-4; } return on;
}
export const slide = sl => { const t = things.get(sl.own); return t ? t.group.position.clone().sub(t.rest) : new THREE.Vector3(); }; // écart entre l'objet qui porte cet emplacement et sa place

// ── Imprimantes : une par ligne de l'aménagement, dessinées par machine.js ───
export const machines = []; // Machine, avec en plus .id .name .zone(unité)
// ── Appareils TigerTag, nuancier et petits objets ───────────────────────────
export const gear = new Map(); // id -> { key, o, group, screen, sees }
function placeGear(p) {
  for (const [id, g] of gear) { const o = p.gear.find(o => o.id === id); if (!o || look(o) !== g.key) { scene.remove(g.group); forget(g.group); g.group.traverse(o => o.material?.dispose && !Object.values(M).includes(o.material) && o.material.dispose()); gear.delete(id); } if (g.wire) { scene.remove(g.wire); forget(g.wire); g.wire = null; } }
  for (const o of p.gear) {
    let g = gear.get(o.id); if (!g) { g = buildGear(o); g.key = look(o); scene.add(g.group); gear.set(o.id, g); } g.o = o;
    if (g.cables) g.cables.visible = wid === 'maker' && !!o.under && !o.y && Math.abs(o.z + 0.6) < 0.3 && !o.turn;
    if (o.on === 'mur') { if (GEAR[o.type].grow) g.group.scale.setScalar(o.k || 1); seat(o.id, 'gear', g.group, o.x, o.y, -4); continue; }
    g.group.rotation.y = rad(o); g.group.scale.setScalar(o.k || 1); seat(o.id, 'gear', g.group, o.x, o.y ?? DESK, o.z);
    if (g.port && o.lane !== undefined) { // câble USB jusqu'au passe-câble, au fond du plateau
      const w = g.wire = new THREE.Group(), a = g.group.localToWorld(new THREE.Vector3(...g.port)), y = DESK + 0.03, back = o.rect[2] - 0.12; cable(w, [g.group.localToWorld(new THREE.Vector3(g.port[0], g.port[1], g.port[2] + 0.12)), a, new THREE.Vector3(o.x + (a.x - o.x) * 0.7, y, back + 0.02), new THREE.Vector3(o.lane, y, Math.min(back - 0.05, -2.9 + (back + 2.9) * 0.6)), new THREE.Vector3(o.lane, y, -3.55), new THREE.Vector3(o.lane, y, -3.68), new THREE.Vector3(o.lane, DESK - 0.2, -3.72)].map(v => v.toArray()));
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 28), M.black); r.rotation.x = Math.PI / 2; r.position.set(o.lane, DESK + 0.01, -3.72); w.add(r); rod(w, M.gloss, 0.09, 0.01, 'y', o.lane, DESK + 0.003, -3.72, 24); scene.add(w);
    }
    if (g.slot) slots.push({ id: `table:${o.id}`, own: o.id, label: g.slot.label, zone: 'table', gear: true, stand: true, yaw: g.group.rotation.y, base: g.group.localToWorld(g.slot.base.clone()), out: g.slot.out, locked: false });
  }
}
const look = o => JSON.stringify([o.type, o.color, o.color2, o.hand, o.w, o.portrait, ...(GEAR[o.type].text ? [drawn(o)] : [])]);
export function sketch(o) { const g = gear.get(o.id); if (!g) return; forget(g.group); g.group.clear(); g.group.add(...buildGear(o).group.children); g.key = ''; } // aperçu d'un texte pendant la frappe ; redessiné pour de bon à l'enregistrement
export const racks = new Map(); // id -> { key, group, slots, pivot }
function placeRacks(p) { // ne redessine que ce qui a changé ; un déplacement ne change rien
  const sig = ({ x, y, z, on, under, turn, size, temp, hum, dark, ...q }) => JSON.stringify([q, y === 0]);
  for (const [id, r] of racks) if (!p.racks.some(q => q.id === id && sig(q) === r.key)) { scene.remove(r.group); forget(r.group); racks.delete(id); }
  for (const id of Object.keys(pivots)) if (!id.startsWith('ams')) delete pivots[id];
  for (const q of p.racks) {
    let r = racks.get(q.id); const shut = q.loaded && q.type === 'boite'; // une boîte qui en porte une autre reste fermée
    if (!r) {
      r = buildRack({ ...q, hum: null, locked: null }); r.key = sig(q); scene.add(r.group); racks.set(q.id, r); r.slots.forEach(s => { s.zone = s.own = q.id; s.local = s.base.clone(); if (shut) s.out.set(0, 0, 3.2); s.front = s.out; });
      r.blocks = r.slots.filter(s => q.locked?.includes(s.id.split(':').slice(-3).join(':'))).map(s => { s.locked = true; const b = buildBlock(s.half); b.position.copy(s.local); b.userData.slot = s; r.group.add(b); return b; });
    }
    r.group.rotation.y = rad(q); seat(q.id, 'rack', r.group, q.x, q.y, q.z); r.slots.forEach(s => { s.base.copy(r.group.localToWorld(s.local.clone())); s.out = q.under ? new THREE.Vector3(0, 0.2, 5.5) : facing(s.front, rad(q)); // sous un meuble, une bobine sort par l'avant
      s.yaw = rad(q); });
    slots.push(...r.slots); if (r.pivot && !shut) pivots[q.id] = r.pivot;
  }
}
export const forget = g => g.traverse(o => { const k = glassMeshes.indexOf(o); if (k >= 0) glassMeshes.splice(k, 1); o.geometry?.dispose(); o.userData.tex?.dispose(); });
function placeMachines(p) {
  const old = machines.splice(0); for (const z of Object.keys(pivots)) if (z.startsWith('ams')) delete pivots[z];
  for (const d of p.printers) {
    const key = JSON.stringify([d.printer, d.ams, d.mount, !!d.ext, d.pad]), k = old.findIndex(m => m.id === d.id && m.key === key); // inchangée : l'impression continue
    const m = k >= 0 ? old.splice(k, 1)[0] : Object.assign(new Machine({ ...d, progress: 0.62 - 0.13 * (machines.length % 4) }), { id: d.id, key }); m.name = d.name; m.show(d.piece); machines.push(m);
    const g = m.group; scene.add(g); g.rotation.y = rad(d); seat(d.id, 'printer', g, d.x, d.y, d.z); m.foot = d.foot;
    m.slots.forEach(s => slots.push({ ...s, id: `ams:${d.id}:${s.unit}:${s.tray}`, label: s.ext ? `${d.name} · ${tl('Bobine externe')}` : `${d.name} · ${m.printer.t.build ? m.units[s.unit].t.name + (m.units.length > 1 ? ` ${s.unit + 1}` : '') : `AMS ${s.unit + 1}`} · T${s.tray + 1}`, zone: `ams:${d.id}:${s.unit}`, own: d.id, ams: true, base: g.localToWorld(s.base.clone()), out: facing(s.out || new THREE.Vector3(0, 2, 1.3), rad(d)), yaw: rad(d) + (s.turn || 0), locked: false }));
    m.units.forEach((u, i) => { if (u.pivot) pivots[`ams:${d.id}:${i}`] = u.pivot; });
  }
  old.forEach(m => { scene.remove(m.group); forget(m.group); });
}

// ── Lumières ────────────────────────────────────────────────────────────────
export const sun = new THREE.DirectionalLight(0xffdcb0, 5.2);
sun.target.position.set(3, 9, -1); sun.position.set(3 - 30, 9 + 13.5, -1 + 30); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 17, bottom: -15, near: 2, far: 75 });
scene.add(sun, sun.target);
// le soir : un plafonnier à large faisceau, seul à porter des ombres quand le soleil est couché
export const ceiling = new THREE.SpotLight(0xffdfb6, 2100, 90, 0.68, 0.85, 2);
ceiling.castShadow = true; ceiling.shadow.mapSize.set(2048, 2048); ceiling.shadow.bias = -0.0004; ceiling.shadow.normalBias = 0.03; ceiling.shadow.radius = 5; ceiling.shadow.camera.near = 6; ceiling.visible = false; scene.add(ceiling, ceiling.target);

// ── Univers ─────────────────────────────────────────────────────────────────
const built = {}; let world = null, sign = null, current = null, wid = null;
const scaled = (m, [x, y]) => { const q = m.clone(); for (const k of ['map', 'normalMap']) if (q[k]) q[k] = rep(q[k], x, y); return q; };
const oak = (color, o) => { const m = M.oak.clone(); m.color.set(color); return Object.assign(m, o); };
export const TOPS = { '': { name: tl('D’origine') }, chene: { name: tl('Chêne'), mat: M.oak }, noyer: { name: tl('Noyer'), mat: oak(0x7d5338) }, noir: { name: tl('Bois noir'), mat: oak(0x3a3735) }, blanc: { name: tl('Blanc'), mat: phys({ color: 0xe6e6e2, roughness: 0.38, clearcoat: 0.2 }) }, inox: { name: tl('Inox'), mat: phys({ color: 0xb9bdc1, metalness: 1, roughness: 0.4, roughnessMap: T.brushedRough }) }, vert: { name: tl('Tapis vert'), mat: phys({ color: 0x24503f, roughness: 0.85, normalMap: rep(T.grainNormal, 8, 3) }) } };
const look3d = { wall: '', top: '' };
export function setLook(o) { Object.assign(look3d, o); if (world) paintWalls(); if (current) furnish(); }
function paintWalls() { for (const m of [world.back, world.left, world.high]) { m.userData.c0 ??= m.color.getHex(); if (look3d.wall) m.color.set(look3d.wall); else m.color.setHex(m.userData.c0); } }
export const desks = new Map(); // id -> { key, g, strip }
export const decor = () => world.g;
function furnish() { // meubles dans le style de l'univers, reconstruits seulement si leur aspect change ; le décor de droite se décale
  for (const [id, d] of desks) if (!current.furniture.some(f => f.id === id)) { scene.remove(d.g); d.g.traverse(o => o.geometry?.dispose()); desks.delete(id); }
  for (const f of current.furniture) {
    const key = [wid, look3d.top, f.w].join(); let d = desks.get(f.id);
    if (d?.key !== key) {
      if (d) { scene.remove(d.g); d.g.traverse(o => o.geometry?.dispose()); }
      const g = new THREE.Group(); scene.add(g); desks.set(f.id, d = { key, g }); WORLDS[wid].desk(g, DESK, f.w); const mat = TOPS[look3d.top]?.mat;
      if (mat) { const big = g.children.reduce((a, m) => { m.geometry?.computeBoundingBox?.(); const s = m.geometry?.boundingBox?.getSize(new THREE.Vector3()), v = s ? s.x * s.y * s.z : 0; return v > a.v ? { v, m } : a; }, { v: 0 }).m, old = big.material; g.traverse(m => { if (m.material === old) m.material = mat; }); } // le plus gros volume est le plateau
    }
    if (!!ledOf(f) !== !!d.strip) { // bandeau LED sous le plateau
      if (d.strip) { d.g.remove(d.under); forget(d.under); d.strip = null; } else { const [down, z] = WORLDS[wid].led || [0.42, 2.7]; d.under = new THREE.Group(); d.under.userData.loose = true; d.under.position.set(0, DESK - down, z); d.g.add(d.under); d.strip = strip(d.under, f.w - 2, 0, [down - 2.6, -3.97 - z]); d.strip.hit.userData.lamp = f.id; }
    }
    seat(f.id, 'furniture', d.g, f.x, 0, 0);
  }
  if (world.board) { world.board.visible = current.boardX !== undefined; if (world.board.visible) seat('board', 'board', world.board, current.boardX, current.boardY, -4); }
  seat('decor', 'decor', world.side, current.shift, 0, 0); seat('sign', 'sign', sign, current.signX, current.signY, SIGN_AT[2]);
}
export function setWorld(id, tier) {
  const w = WORLDS[id], b = built[id] ??= (() => { const g = new THREE.Group(), side = new THREE.Group(), m = w.wall(), [s, t] = w.scale || [[10, 6], [0.09, 0.09]]; g.add(side); let board = null; const tools = new THREE.Group(); if (hasBoard(id)) { board = new THREE.Group(); board.position.set(0, BOARD_Y, -4); tools.position.set(0, -BOARD_Y, 4); board.add(tools); g.add(board); } w.build(g, DESK, side, tools); scene.add(g); return { g, side, board, back: scaled(m, s), left: scaled(m, t), high: scaled(m, w.scale ? [6, 3.75] : [5.4, 2.7]), floor: w.floor() }; })();
  if (world) world.g.visible = false; world = b; wid = site.world = id; b.g.visible = true; back.material = b.back; left.material = b.left; high.material = b.high; ground.material = b.floor; paintWalls();
  drawSign(tier); if (current) furnish();
}
export function drawSign(tier) { if (sign) { scene.remove(sign); forget(sign); } sign = buildSign(prefs.style || WORLDS[wid].sign, tier); sign.position.set(...SIGN_AT); scene.add(sign); if (current) seat('sign', 'sign', sign, current.signX, current.signY, SIGN_AT[2]); }
export const signFace = () => { let f = null; sign?.traverse(o => { if (o.userData.face) f = o; }); return f; };
export const signHit = ray => ray.intersectObject(sign, true).length > 0;
export function setLayout(l) { // l : aménagement déjà vérifié par plan()
  current = plan(l); for (const t of things.values()) t.live = false; slots.length = 0; placeGear(current); for (const p of current.spots) for (let k = 0; k < (p.lean ? 2 : 3); k++) slots.push({ id: `${p.id}:${k}`, own: p.on, label: p.label, zone: 'table', pile: p.id, level: k, lean: p.lean, base: new THREE.Vector3(p.x, p.y ?? DESK, p.z), under: p.under, out: p.under ? new THREE.Vector3(0, 0.4, 5.5) : new THREE.Vector3(0, 2.6, 1), flat: true, locked: false }); placeRacks(current); placeMachines(current); furnish();
  for (const [id, t] of things) if (!t.live) things.delete(id); else if (t.shown) t.group.position.copy(t.shown); // repart d'où il est affiché
  const e = current.shift, c = sun.shadow.camera; sun.target.position.x = 3 + e / 2; sun.position.set(sun.target.position.x - 30 * (1 + e / 60), 9 + 13.5 * (1 + e / 60), -1 + 30 * (1 + e / 60));
  ceiling.position.set(3 + e / 2, 29 + e * 0.3, 15 + e * 0.2); ceiling.target.position.set(3 + e / 2, 7, -2); ceiling.userData.k = 2100 * (1 + e / 34) ** 2; if (ceiling.intensity) ceiling.intensity = ceiling.userData.k; ceiling.angle = Math.min(1, 0.68 + e * 0.006);
  Object.assign(c, { left: -21 - e / 2, right: 21 + e / 2, far: 75 + e * 1.6 }); c.updateProjectionMatrix();
  return current;
}
