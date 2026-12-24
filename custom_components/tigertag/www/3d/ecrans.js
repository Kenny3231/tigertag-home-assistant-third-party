// Tableau de bord Home Assistant, site internet ou caméras sur l'écran des portables et des télés murales. Comme la photo de l'affiche (squad.js), la page web est derrière la vue 3D et l'écran est percé :
// ce qui passe devant le portable la cache donc vraiment. Elle ne reçoit clics et clavier que quand on s'installe devant (openScreen).
import * as THREE from 'three';
import { label, image } from './textures.js';
import { FONT } from './parts.js';
import { wall } from './cameras.js';
import { tl } from './i18n.js';

const LIVE = 2, WIDTH = 1600, CAMS = 'cams:'; // WIDTH : grand côté de la page, en pixels. shortcut: chaque écran charge un Home Assistant complet, donc 2 au plus, et 2 pour les caméras ; à revoir si HA permet d'afficher une vue seule
let used = null; // portable devant lequel on est installé
const host = document.querySelector('#ecrans'), frames = new Map(), sheets = new Map(); // id du portable -> { path, el, ready } ; fiche de bobine affichée par-dessus -> { el, ready }
window.tigertag3d = true; // un tableau de bord qui contient cet atelier ne doit pas s'afficher en boucle
const nested = (() => { try { for (let w = window; w !== w.parent;) { w = w.parent; if (w.tigertag3d) return true; } } catch { /* page d'un autre site au-dessus */ } return false; })();
const signedIn = () => { try { return !!localStorage.getItem('hassTokens'); } catch { return false; } }; // l'application mobile garde sa connexion ailleurs : la page demanderait un mot de passe
export const PATH = /^[\w-]+(\/[\w-]+)?$/; // tableau, ou tableau/vue
export const address = s => { try { const u = new URL(/^[a-z][\w+.-]*:\/\//i.test(s) ? s : `https://${s}`); u.username = u.password = ''; return /^https?:$/.test(u.protocol) && u.href.length < 2000 ? u.href : ''; } catch { return ''; } }; // adresse saisie -> adresse complète, ou '' ; ni script ni mot de passe
// YouTube refuse d'être affiché ailleurs, sauf son lecteur : lien d'une vidéo ou d'une liste -> adresse du lecteur, sinon ''
export function player(url) {
  const u = new URL(url), p = u.pathname.split('/'), q = u.searchParams, short = u.hostname === 'youtu.be'; if (!short && !/^((www|m|music)\.)?youtube\.com$/.test(u.hostname)) return '';
  const id = short ? p[1] : p[1] === 'watch' ? q.get('v') : ['shorts', 'live', 'embed'].includes(p[1]) ? p[2] : '', list = q.get('list'), out = new URLSearchParams(); if (/^[\w-]+$/.test(list || '')) out.set('list', list); if (/^\d+s?$/.test(q.get('t') || '')) out.set('start', parseInt(q.get('t')));
  return /^[\w-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}?${out}` : p[1] === 'playlist' && out.has('list') ? `https://www.youtube-nocookie.com/embed/videoseries?${out}` : '';
}
const go = f => { const p = f.web && player(f.path); f.el.referrerPolicy = p ? 'strict-origin-when-cross-origin' : 'no-referrer'; f.el.src = f.web ? p || f.path : `/${f.path}?kiosk`; }; // le lecteur YouTube refuse de démarrer sans l'origine de la page (erreur 153)
const SAFE = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'; // sans allow-top-navigation : un site ne peut pas remplacer la page de Home Assistant

// tableaux de bord visibles par l'utilisateur : [[chemin, titre], …]
export const dashboards = h => Object.values(h?.panels || {}).filter(p => p.component_name === 'lovelace' && PATH.test(p.url_path)).map(p => [p.url_path, (p.title && (h.localize?.(`panel.${p.title}`) || p.title)) || tl('Vue d’ensemble')]).sort((a, b) => a[1].localeCompare(b[1]));
const known = {}; // vues déjà lues ; undefined tant que la réponse n'est pas là
export function views(h, dash, done) {
  if (known[dash] || !h) return known[dash] || []; known[dash] = [];
  h.callWS({ type: 'lovelace/config', url_path: dash === 'lovelace' ? null : dash, force: false }).then(c => { known[dash] = (c.views || []).map((v, i) => [PATH.test(v.path || '') && !v.path.includes('/') ? v.path : String(i), v.title || tl`Vue ${i + 1}`, v.subview]).filter(v => !v[2]).map(v => v.slice(0, 2)); done(); }).catch(() => { /* tableau généré par HA : pas de liste de vues */ });
  return [];
}

const HOLE = new THREE.MeshBasicMaterial({ color: 0 }); HOLE.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(0.0);').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', ''); };
const tiger = await image('assets/logo_tigersystem.webp'); // logo de TigerSystem
function wallpaper([w, h], text) {
  const W = 1024, H = Math.round(W * h / w);
  return new THREE.MeshBasicMaterial({ map: label(W, H, c => {
    c.fillStyle = '#000c0f'; c.fillRect(0, 0, W, H); const g = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.55); g.addColorStop(0, '#ff7a1855'); g.addColorStop(1, '#ff7a1800'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const q = H * 0.4, x = (W - q) / 2, y = H * 0.12; if (tiger) { c.save(); c.beginPath(); c.roundRect(x, y, q, q, q * 0.2); c.clip(); c.drawImage(tiger, x, y, q, q); c.restore(); }
    c.textBaseline = 'middle'; c.font = `600 96px ${FONT}`; const a = c.measureText('Tiger').width, at = (W - a - c.measureText('HA').width) / 2; c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('Tiger', at, H * 0.67); c.fillStyle = '#ff7a18'; c.fillText('HA', at + a, H * 0.67);
    c.fillStyle = '#c9d2d4'; c.textAlign = 'center'; let s = 30; do c.font = `600 ${s}px ${FONT}`; while (c.measureText(text).width > W * 0.9 && --s > 14); c.fillText(text, W / 2, H * 0.85);
  }) });
}
// fiche de la bobine posée sur le TigerPOD voisin : une page derrière l'écran, car les photos du catalogue TigerTag ne peuvent pas être peintes dans la 3D (pas d'en-tête CORS)
const el = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
const px = ([w, h]) => { const k = WIDTH / Math.max(w, h); return [Math.round(w * k), Math.round(h * k)]; }, fit = (e, view) => { const [w, h] = px(view); e.style.width = `${w}px`; e.style.height = `${h}px`; };
function sheet(view, d) {
  const page = el('div', view[1] > view[0] ? 'fiche haut' : 'fiche'), pic = el('div', 'photo'), info = el('div', 'infos'), pct = Math.round(Math.min(1, d.weight / (d.cap || 1000)) * 100), bar = el('div', pct < 35 ? 'jauge bas' : 'jauge'), fill = el('i', ''); fit(page, view);
  pic.style.background = d.fond; if (d.img) { const i = el('img', ''); Object.assign(i, { alt: '', referrerPolicy: 'no-referrer', onload: () => { pic.style.background = '#fff'; }, onerror: () => i.remove(), src: d.img }); pic.append(i); } // photo introuvable : la couleur reste
  fill.style.width = `${pct}%`; bar.append(fill); info.append(el('small', '', tl('Sur le TigerPOD')), el('h1', '', d.name), el('p', '', [d.brand, d.material].filter(Boolean).join(' · ')), el('b', '', d.unknown ? tl('Poids inconnu') : `${d.weight} g · ${pct} %`), ...(d.unknown ? [] : [bar]), el('p', '', `${tl('Buse')} ${d.nozzle} °C`), el('p', '', `${tl('Plateau')} ${d.bed} °C`));
  page.append(pic, info); return page;
}
// sans l'extension « kiosk-mode », on retire le menu et la barre de titre de la page affichée ; structure inconnue : ils restent, sans gêner
export function strip(doc) {
  const main = doc.querySelector('home-assistant')?.shadowRoot?.querySelector('home-assistant-main'), drawer = main?.shadowRoot?.querySelector('ha-drawer'), root = drawer?.querySelector('ha-panel-lovelace')?.shadowRoot?.querySelector('hui-root')?.shadowRoot;
  if (!root) return false; const css = (r, t) => { if (r && !r.querySelector('#atelier')) { const s = doc.createElement('style'); s.id = 'atelier'; s.textContent = t; r.append(s); } };
  doc.documentElement.style.scrollbarWidth = 'none'; main.style.setProperty('--mdc-drawer-width', '0px'); main.style.setProperty('--ha-sidebar-width', '0px'); css(main.shadowRoot, 'ha-sidebar { display: none !important; } ha-drawer { --ha-sidebar-width: 0px; --mdc-drawer-width: 0px; }');
  css(drawer.shadowRoot, 'aside, .mdc-drawer { display: none !important; } .mdc-drawer-app-content, .app-content { margin: 0 !important; padding: 0 !important; width: 100% !important; }'); css(root, '.header { display: none !important; } #view, hui-view-container { padding-top: 0 !important; margin-top: 0 !important; min-height: 100vh !important; }'); return true;
}

// à chaque relecture de HA : une page par portable réglé, retirée avec lui. true si un écran a changé
export function syncScreens(gear, h) {
  const all = [...gear.values()].filter(g => g.sees === 'dash'), can = !!h && signedIn(), wants = g => host && !nested && (g.o.web || (g.o.cams ? h && CAMS : can && PATH.test(g.o.dash || '') && g.o.dash)), lit = all.filter(wants), live = [false, true].flatMap(c => lit.filter(g => (wants(g) === CAMS) === c).slice(0, LIVE)); let changed = false;
  for (const [id, f] of frames) { const g = live.find(g => g.o.id === id); if (g && f.web && g.o.web) { if (f.path !== g.o.web) { f.path = g.o.web; go(f); } } else if (!g || f.web !== !!g.o.web || f.path !== wants(g)) { f.wall?.stop(); f.el.remove(); frames.delete(id); } }
  for (const g of live) if (!frames.has(g.o.id)) {
    if (wants(g) === CAMS) { const w = wall(); if (g.o.id === used) w.el.className += ' on'; host.append(w.el); frames.set(g.o.id, { path: CAMS, web: false, el: w.el, ready: true, wall: w }); continue; }
    const el = document.createElement('iframe'), web = !!g.o.web, f = { path: wants(g), web, el, ready: false }; Object.assign(el, { title: web ? tl('Site internet') : tl('Tableau de bord'), tabIndex: -1, allow: 'fullscreen; encrypted-media' }); if (web) el.sandbox = SAFE; setTimeout(() => { if (!el.isConnected) return; el.onload = () => { if (web) f.ready = true; else if (!n) look(); }; go(f); }, performance.now() < 15000 ? 3000 : 0); if (g.o.id === used) { el.className = 'on'; el.tabIndex = 0; }
    let n = 0; const look = () => { if (!el.isConnected) return; let ok = false; try { ok = strip(el.contentDocument); } catch { /* pas encore chargée */ } if (ok || ++n > 60) f.ready = true; else setTimeout(look, 500); };
    host.append(el); frames.set(g.o.id, f);
  }
  for (const [id, f] of frames) { const g = gear.get(id), [w, t] = g.view; if (f.view !== g.view) { f.view = g.view; fit(f.el, g.view); } f.wall?.update(h, g.o.cams, t > w); } // la télé a pu changer de taille ou de sens
  for (const [id, f] of sheets) if (!all.some(g => g.o.id === id)) { f.el.remove(); sheets.delete(id); }
  for (const g of all) {
    const f = frames.get(g.o.id), text = f ? tl('Chargement…') : g.o.cams ? h ? tl('Trop d’écrans allumés en même temps') : '' : !g.o.web && !PATH.test(g.o.dash || '') ? '' : can || g.o.web ? tl('Trop d’écrans allumés en même temps') : tl('Tableau de bord indisponible ici'), card = g.o.id !== used && g.card, key = card ? JSON.stringify(card) : f?.ready ? 'live' : g.o.off ? 'off' : text;
    if (g.shown === key) continue; g.shown = key; sheets.get(g.o.id)?.el.remove(); sheets.delete(g.o.id); if (card && host) { const page = sheet(g.view, card); host.append(page); sheets.set(g.o.id, { el: page, ready: true }); } const old = g.screen.material; g.screen.material = card || f?.ready ? HOLE : g.o.off ? new THREE.MeshBasicMaterial({ color: 0x030304 }) : wallpaper(g.view, text); if (old !== HOLE) { old.map?.dispose(); old.dispose(); } changed = true;
  }
  return changed;
}

export const screenOf = id => { const f = frames.get(id); return f?.ready ? { web: f.web, url: f.web ? f.path : `/${f.path}` } : null; };
export const reload = id => { const f = frames.get(id); if (f) go(f); };
export function openScreen(id) { used = id; host.inert = !id; for (const [k, f] of frames) { f.el.classList.toggle('on', k === id); f.el.tabIndex = k === id ? 0 : -1; if (k === id) f.el.focus({ preventScroll: true }); } } // null : plus aucun écran n'écoute

addEventListener('pagehide', () => { for (const f of frames.values()) f.wall?.stop(); }); // on quitte l'atelier : les caméras sont libérées
const mat = new THREE.Matrix4(), flat = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3();
export function placeScreens(gear, camera, photo) { // à chaque image : la page suit l'écran, avec la même perspective
  for (const [id, f] of [...frames, ...sheets]) {
    const g = gear.get(id), s = g?.screen; let on = !!s && f.ready && !photo && (sheets.get(id) || f) === f; // la fiche cache la page
    if (on) { v.setFromMatrixPosition(s.matrixWorld); n.set(0, 0, 1).transformDirection(s.matrixWorld); on = n.dot(v.clone().sub(camera.position)) < 0; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) on &&= v.set(x * g.view[0] / 2, y * g.view[1] / 2, 0).applyMatrix4(s.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z < -camera.near; }
    const show = on ? 'visible' : 'hidden'; if (f.el.style.visibility !== show) f.el.style.visibility = show; if (!on) continue; // pas display: none, qui arrêterait la page
    const k = Math.max(...g.view) / WIDTH, W = innerWidth / 2, H = innerHeight / 2; mat.set(W, 0, 0, W, 0, -H, 0, H, 0, 0, 0, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(s.matrixWorld).multiply(flat.set(k, 0, 0, -g.view[0] / 2, 0, -k, 0, g.view[1] / 2, 0, 0, 1, 0, 0, 0, 0, 1));
    const e = mat.elements; e[2] = e[6] = e[14] = 0; e[10] = 1; const t = `matrix3d(${e.map(x => +x.toFixed(8)).join(',')})`; if (t === f.t) continue; f.t = t; f.el.style.transform = t; f.el.style.zIndex = Math.round(1e4 - 10 * camera.position.distanceTo(v.setFromMatrixPosition(s.matrixWorld))); // le plus proche devant
  }
}
