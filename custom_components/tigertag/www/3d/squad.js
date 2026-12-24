// TigerSquad : affiche encadrée, néon ou plaque de garage, avec photo de profil, niveau et XP.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, phys, glow, glassMeshes, box, rod, plate, cut, FONT } from './parts.js';
import { SQUAD } from './data.js';
import { tl, locale } from './i18n.js';

// couleurs relevées sur les badges officiels
export const TIERS = {
  bronze: { name: tl('Bronze'), color: '#e07a2c', neon: '#ff5a08', dark: '#3a1c0b' }, silver: { name: tl('Argent'), color: '#c3cbe0', neon: '#b9c8ff', dark: '#262c3c' },
  gold: { name: tl('Or'), color: '#ffc400', neon: '#ff9d00', dark: '#3b2b04' }, platinum: { name: tl('Platine'), color: '#3f9bff', neon: '#1a6dff', dark: '#0a2350' },
};
const ids = Object.keys(TIERS), files = await Promise.all([...ids.map(t => T.image(`assets/tigersquad-${t}.webp`)), T.image('assets/logo_tigertag.svg'), SQUAD.photo && T.image(SQUAD.photo)]);
const badge = Object.fromEntries(ids.map((t, i) => [t, files[i]])), logo = files[4], photo = files[5]; let account = false;
// choix de l'utilisateur : style ('' = celui de la pièce) et photo ('compte' ou 'demo'), gardés dans le navigateur
export const prefs = { style: '', photo: 'compte' };
try { const p = JSON.parse(localStorage.getItem('affiche')) || {}; if (['affiche', 'neon', 'plaque'].includes(p.style)) prefs.style = p.style; if (p.photo === 'demo') prefs.photo = 'demo'; } catch { /* réglage illisible : valeurs de départ */ }
export const hasAccount = () => account;
export function setPrefs(p) { Object.assign(prefs, p); try { localStorage.setItem('affiche', JSON.stringify(prefs)); } catch { /* navigation privée : le choix vaut pour cette visite */ } }
// L'hébergeur de la photo TigerTag refuse son usage dans une texture. Comme le widget, on l'affiche donc avec une balise image : elle est derrière la vue 3D, et l'affiche est percée à cet endroit.
const me = typeof document === 'undefined' ? null : document.querySelector('#me');
export async function setSquad(p) { Object.assign(SQUAD, { name: p.name || 'TigerTag', xp: p.xp, tier: p.tier }); if (!p.photo || !me) { account = false; return; } if (me.src !== p.photo) { me.src = p.photo; try { await me.decode(); account = true; } catch { account = false; me.removeAttribute('src'); } } }
const mine = () => account && prefs.photo === 'compte';
function hole(p, x, y, z, r, lit) { // disque percé : son opacité rend la lumière et les ombres de la pièce sur la photo
  const m = new THREE.MeshLambertMaterial(lit ? { color: 0, emissive: 0xffffff } : { color: 0xffffff });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - clamp(pow(dot(outgoingLight, vec3(0.3333)), 0.42), 0.0, 1.0));').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', ''); };
  const d = new THREE.Mesh(new THREE.CircleGeometry(r, 72), m); d.position.set(x, y, z); d.receiveShadow = true; d.userData.face = r; p.add(d);
}
const none = () => SQUAD.xp === null, level = t => none() ? '' : tl`Niveau ${t.name}`, xp = () => none() ? '' : `${SQUAD.xp.toLocaleString(locale)} XP`; // xp null : compte sans TigerSquad, ni niveau ni badge

const fit = (c, img, x, y, w, h) => { if (!img) return; const k = Math.min(w / img.width, h / img.height); c.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k); };
function words(c, str, x, y, size, color, max) { c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${size}px ${FONT}`; const w = c.measureText(str).width; if (w > max) c.font = `700 ${size * max / w}px ${FONT}`; c.fillText(str, x, y); }
function portrait(c, x, y, r, t) { // photo de profil ronde ; sans photo, l'initiale du pseudo
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.fillStyle = t.dark; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (photo && !mine()) { const k = Math.max(2 * r / photo.width, 2 * r / photo.height); c.drawImage(photo, x - photo.width * k / 2, y - photo.height * k / 2, photo.width * k, photo.height * k); } else words(c, SQUAD.name[0].toUpperCase(), x, y, r, t.color, r);
  c.restore();
}
function poster(id, worn) {
  const t = TIERS[id];
  return (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.36, 0, w / 2, h * 0.36, h * 0.75); g.addColorStop(0, t.dark); g.addColorStop(1, '#0a0c10'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h * 0.38); c.globalAlpha = 0.16; c.fillStyle = t.color; for (let i = 0; i < 24; i += 2) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, h, i * Math.PI / 12, (i + 1) * Math.PI / 12); c.fill(); } c.restore();
    c.strokeStyle = t.color; c.lineWidth = w * 0.008; c.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08);
    words(c, 'TIGERSQUAD', w / 2, h * 0.1, w * 0.13, '#fff', w * 0.8);
    portrait(c, w / 2, h * 0.36, w * 0.29, t); c.lineWidth = w * 0.018; c.beginPath(); c.arc(w / 2, h * 0.36, w * 0.29, 0, 7); c.stroke();
    if (!mine() && !none()) fit(c, badge[id], w * 0.76, h * 0.5, w * 0.34, w * 0.34);
    words(c, SQUAD.name, w / 2, h * 0.655, w * 0.085, '#fff', w * 0.8); words(c, level(t), w / 2, h * 0.715, w * 0.06, t.color, w * 0.8);
    words(c, xp(), w / 2, h * 0.805, w * 0.15, t.color, w * 0.84); fit(c, logo, w / 2, h * 0.91, w * 0.3, h * 0.105);
    if (worn) { c.globalAlpha = 0.35; for (let i = 0; i < 260; i++) { const e = T.rnd() < 0.5; c.fillStyle = T.rnd() < 0.5 ? '#6b4a33' : '#9aa0a3'; c.fillRect(e ? (T.rnd() < 0.5 ? T.rnd() ** 3 * w * 0.2 : w - T.rnd() ** 3 * w * 0.2) : T.rnd() * w, T.rnd() * h, 1 + T.rnd() * 7, 1 + T.rnd() * 5); } c.globalAlpha = 1; }
  };
}

// style : affiche, neon ou plaque. Centré sur (0, 0), dos contre le mur (z = 0).
export function buildSign(style, id) {
  const g = new THREE.Group(), t = TIERS[id], W = 4.2, H = 5.94; // A2
  const face = z => { if (!mine()) return; hole(g, 0, H * 0.14, z + 0.004, W * 0.281, false); cut(g, W * 0.34, W * 0.34, W * 0.26, 0, z + 0.01, (c, w) => fit(c, badge[id], w / 2, w / 2, w, w), 260); };
  if (style === 'affiche') {
    for (const [w, h, x, y] of [[W + 0.4, 0.2, 0, H / 2 + 0.1], [W + 0.4, 0.2, 0, -H / 2 - 0.1], [0.2, H, W / 2 + 0.1, 0], [0.2, H, -W / 2 - 0.1, 0]]) box(g, M.black, w, h, 0.25, x, y, 0.125, 0.02);
    plate(g, W, H, 0, 0, 0.12, poster(id), 260); face(0.12);
  } else if (style === 'plaque') { // tôle émaillée vissée, éclairée par une applique
    box(g, M.alu, W + 0.12, H + 0.12, 0.04, 0, 0, 0.05, 0.02); const p = plate(g, W, H, 0, 0, 0.075, poster(id, true), 260); p.material.roughness = 0.28; p.material.clearcoat = 0.6; face(0.075);
    for (const x of [-1, 1]) for (const y of [-1, 1]) rod(g, M.steel, 0.07, 0.05, 'z', x * (W / 2 - 0.09), y * (H / 2 - 0.09), 0.09, 16);
    rod(g, M.black, 0.05, 1.1, 'z', 0, H / 2 + 0.75, 0.55, 16); const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.62, 0.5, 40, 1, true), phys({ color: 0x1d3a2c, roughness: 0.35, side: THREE.DoubleSide })); shade.position.set(0, H / 2 + 0.6, 1.1); shade.castShadow = true; g.add(shade);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), glow(0xffd9a0, 3)); b.position.set(0, H / 2 + 0.45, 1.1); g.add(b);
    const l = new THREE.PointLight(0xffca85, 9, 14, 2); l.position.set(0, H / 2 + 0.2, 1.3); g.add(l);
  } else {
    const c = new THREE.Color(t.neon), lit = glow(c, 1.15), z = 0.28;
    const tube = (pts, closed, mat = lit) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], z)), closed, 'catmullrom', 0.08), 160, 0.05, 10, closed), mat); g.add(m); return m; };
    // contour hexagonal du badge, puis cercle de la photo
    tube([0, 1, 2, 3, 4, 5].flatMap(i => [0.04, 0.5, 0.96].map(k => { const a = i * Math.PI / 3 + Math.PI / 6, b = a + Math.PI / 3, r = 3.1; return [(Math.cos(a) * (1 - k) + Math.cos(b) * k) * r, (Math.sin(a) * (1 - k) + Math.sin(b) * k) * r]; })), true);
    tube(Array.from({ length: 24 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 1.2, 0.62 + Math.sin(i / 12 * Math.PI) * 1.2]), true, glow(0xffffff, 1.3));
    const sticker = (w, h, x, y, zz, draw, k) => { const p = plate(g, w, h, x, y, zz, draw, 220, { glow: k }); Object.assign(p.material, { map: p.userData.tex, alphaTest: 0.5, roughness: 1 }); glassMeshes.push(p); return p; };
    if (mine()) hole(g, 0, 0.62, 0.2, 1.15, true); else sticker(2.3, 2.3, 0, 0.62, 0.2, (q, w) => portrait(q, w / 2, w / 2, w / 2 - 2, t), 0.75);
    if (!none()) sticker(1.5, 1.5, 1.0, -0.35, 0.36, (q, w) => fit(q, badge[id], w / 2, w / 2, w, w), 0.85);
    const light = (str, y, size, w, col) => sticker(w, size * 1.3, 0, y, z, (q, a, b) => { words(q, str, a / 2, b / 2, size * 220, col, a * 0.98); q.globalCompositeOperation = 'source-atop'; const m = q.createLinearGradient(0, 0, 0, b); m.addColorStop(0.2, '#ffffff00'); m.addColorStop(0.5, '#ffffff55'); m.addColorStop(0.8, '#ffffff00'); q.fillStyle = m; q.fillRect(0, 0, a, b); }, 1.15);
    light('TIGERSQUAD', 2.14, 0.38, 2.15, '#ffffff'); light(SQUAD.name, -0.98, 0.36, 2.6, '#ffffff'); light(level(t), -1.4, 0.3, 2.6, t.neon); light(xp(), -1.98, 0.6, 2.2, t.neon);
    for (const [x, y] of [[-2.3, 1.2], [2.3, 1.2], [-2.3, -1.2], [2.3, -1.2]]) rod(g, M.black, 0.035, z, 'z', x * 1.166, y, z / 2, 10); // entretoises
    const l = new THREE.PointLight(c, 14, 16, 2); l.position.set(0, 0, 1.1); g.add(l);
  }
  return g;
}
