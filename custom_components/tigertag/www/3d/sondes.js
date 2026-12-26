// Sondes de température et d'humidité des racks : un petit écran par sonde réglée dans la vue Racks de la carte TigerTag, et ses alertes (mêmes seuils, couleurs et effets).
import * as THREE from 'three';
import * as T from './textures.js';
import { M, FONT, phys, box, reg } from './parts.js';
import { TYPES, sizeOf } from './racks.js';
import { racks, forget } from './room.js';
import { num } from './i18n.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HUES = { warn: '#f59e0b', crit: '#ef4444' }, BEAT = { warn: 1.8, crit: 1.1 }, BLINK = { warn: 1.1, crit: 0.75 };
const shown = new Map(); // rack -> { host, key, group, zones }

function face(c, w, h, z) { // écran : humidité en grand, température dessous ; le fond prend la couleur de l'alerte
  c.fillStyle = z.level === 'ok' ? '#b9c2b4' : HUES[z.level]; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#14181a';
  const hum = z.hum === undefined ? '' : z.hum === null ? '– %' : `${Math.round(z.hum)} %`, temp = z.temp === undefined ? '' : z.temp === null ? '– °' : `${num(z.temp, 1)} ${z.unit}`;
  if (hum && temp) { c.font = `600 ${h * 0.5}px ${FONT}`; c.fillText(hum, w / 2, h * 0.52); c.font = `600 ${h * 0.29}px ${FONT}`; c.fillText(temp, w / 2, h * 0.88); }
  else { c.font = `600 ${h * 0.46}px ${FONT}`; c.fillText(hum || temp, w / 2, h * 0.67, w * 0.94); }
}
// où accrocher la sonde : [x, y, z, taille, quart de tour] ; hors du passage des bobines
function spot(q, z, ys, zs, [W, H, D]) {
  const { type } = q, y = ys[z.l ?? 0];
  if (z.d !== null) return [W / 2 + 0.07, z.l === null ? H * 0.5 : y + 0.6, zs[z.d], 0.7, 1]; // un rang : sur le flanc droit, à sa profondeur
  if (z.l !== null) return type === 'mural' ? [W / 2 - 0.6, y - 0.87, 1, 0.7] : type === 'armoire' ? [W / 2 - 0.55, y - 0.3, D / 2 - 0.15, 0.6] : [W / 2 - 0.7, y - (TYPES[type].table ? 0.2 : 0.34), D / 2 + 0.1, TYPES[type].table ? 0.5 : 0.7];
  return { mural: [-W / 2 + 0.65, ys.at(-1) - 0.95, 1, 0.9], boite: [-W / 2 + 0.7, 1.95, D / 2 - 0.2, 1], dome: [-W / 2 + 0.48, 0.68, D / 2 - 0.57, 0.62], armoire: [W / 2 - 1, 0.63, D / 2 + 0.06, 0.75], comptoir: [-W / 2 + 0.5, 0.28, D / 2 + 0.1, 0.55] }[type] || [-W / 2 + 0.75, ys[0] + TYPES[type].top - 0.35, D / 2 + 0.12, 0.9];
}
function build(q, r, env) {
  const group = new THREE.Group(), size = sizeOf(q), [W, H, D] = size, ys = [], zs = []; group.userData.loose = true;
  for (const s of r.slots) { const [d, , l] = s.id.split(':').reverse(); ys[l] = s.local.y; zs[d] = s.local.z; }
  const zones = env.zones.map(z => {
    const part = z.l !== null || z.d !== null, x = W / 2 + (part ? -0.1 : 0.06), y0 = z.l !== null ? ys[z.l] - 0.3 : q.type === 'mural' ? ys.at(-1) - 0.7 : part ? ys.at(-1) - 0.3 : 0.04, y1 = Math.min(H + 0.04, z.l !== null ? ys[z.l] + 1.95 : Infinity), w = 2 * x, h = y1 - y0, y = (y0 + y1) / 2, front = z.d === null ? D / 2 + 0.07 : zs[z.d], back = z.d === null ? -D / 2 + 0.12 : zs[z.d] - 1.03;
    const bar = phys({ color: 0x000000, emissive: 0xffffff, roughness: 1, specularIntensity: 0 }), bars = [[w, 0.05, 0, y0], [w, 0.05, 0, y1], [0.05, h, -x, y], [0.05, h, x, y]].map(([a, b, px, py]) => { const m = box(group, bar, a, b, 0.05, px, py, front, 0); m.castShadow = m.receiveShadow = false; return m; });
    const film = (pw, ph, pz, map) => { const m = reg(new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, map: map || null }))); m.receiveShadow = false; m.position.set(0, y, pz); m.raycast = () => {}; m.userData.tex = map; group.add(m); return m; };
    const m = 1.1, fill = film(w, h, back), halo = film(w + 2 * m, h + 2 * m, front - 0.01, T.label(Math.round((w + 2 * m) * 24), Math.round((h + 2 * m) * 24), (c, cw, ch) => { c.clearRect(0, 0, cw, ch); c.strokeStyle = c.shadowColor = '#fff'; c.lineWidth = 5; for (const b of [22, 12, 6]) { c.shadowBlur = b; c.strokeRect(m * 24, m * 24, cw - m * 48, ch - m * 48); } })); // couronne floue autour de la zone
    let screen = null;
    if (z.temp !== undefined || z.hum !== undefined) {
      const [px, py, pz, k, side] = spot(q, z, ys, zs, size), g = new THREE.Group(); g.position.set(px, py, pz); g.scale.setScalar(k); if (side) g.rotation.y = Math.PI / 2; group.add(g); box(g, M.white, 0.9, 0.62, 0.12, 0, 0, 0, 0.05);
      const tex = T.label(304, 184, () => {}); screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.46), phys({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, roughness: 0.3 })); screen.position.z = 0.063; screen.userData.tex = tex; g.add(screen);
    }
    return { bar, bars, fill, halo, screen };
  });
  r.group.add(group); return { host: r.group, group, zones };
}
// list : rangements de l'aménagement ; envs : ha.js probes()
const shape = e => JSON.stringify(e.zones.map(z => [z.key, z.temp === undefined, z.hum === undefined])); // ce qui oblige à redessiner
export function drawProbes(list, envs) {
  for (const [id, p] of shown) { const e = envs[id], r = racks.get(id), same = r?.group === p.host; if (same && e && shape(e) === p.key) continue; if (same) { p.host.remove(p.group); forget(p.group); } p.zones.forEach(z => { z.bar.dispose(); z.fill.material.dispose(); z.halo.material.dispose(); z.screen?.material.dispose(); }); shown.delete(id); }
  for (const q of list) {
    const env = envs[q.id], r = racks.get(q.id); if (!env?.zones.length || !r) continue; let p = shown.get(q.id);
    if (!p) { p = build(q, r, env); p.key = shape(env); shown.set(q.id, p); }
    env.zones.forEach((z, i) => {
      const v = p.zones[i], sig = JSON.stringify(z); if (v.sig === sig) return; v.sig = sig; v.level = z.level; v.effect = z.effect;
      const hue = HUES[z.level]; if (hue) { v.bar.emissive.set(hue); v.fill.material.color.set(hue); v.halo.material.color.set(hue); }
      if (v.screen) { const t = v.screen.userData.tex, c = t.image; face(c.getContext('2d'), c.width, c.height, z); t.needsUpdate = true; }
    });
  }
  pulse(0);
}
// effets de la carte : 'pulse' respire, 'blink' clignote, 'subtle' reste allumé et seul l'écran bat ; sans alerte, rien autour du rack. Vrai tant qu'un effet bouge
export function pulse(time, photo = false) {
  let alive = false;
  for (const { zones } of shown.values()) for (const v of zones) {
    const on = v.level !== 'ok'; alive ||= on && !calm; const wave = (1 - Math.cos(time * 2 * Math.PI / BEAT[v.level])) / 2, still = calm || v.effect === 'subtle', k = !on ? 0 : still ? 0.6 : v.effect === 'blink' ? +(time % BLINK[v.level] < BLINK[v.level] / 2) : 0.15 + 0.85 * wave;
    v.bar.emissiveIntensity = 0.5 + 2.6 * k; v.bars.forEach(m => { m.visible = on; });
    v.fill.material.opacity = 0.42 * k; v.halo.material.opacity = 0.95 * k; v.fill.visible = v.halo.visible = on && !photo;
    if (v.screen) v.screen.material.emissiveIntensity = on ? 0.85 + 0.6 * (calm ? 0.5 : still ? wave : k) : 0.55;
  }
  return alive;
}
