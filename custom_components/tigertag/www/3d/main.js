import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SPOOLS, LOW_STOCK } from './data.js';
import { Spool, HALF, liftOn, radiusFor } from './spool.js';
import { axisHeight, setMachineCalm } from './machine.js';
import { SQUAD } from './data.js';
import { WORLDS } from './worlds.js';
import { TIERS } from './squad.js';
import { TEXTS, FONTS, fontOf, loadFonts, whenLate, cleanText, missing } from './textes.js';
import { scene, racks, slots, pivots, machines, gear, things, preview, sketch, glide, slide, twist, sun, ceiling, setWorld, setLayout, setLook, TOPS, drawSign, signHit, signFace, desks, decor } from './room.js';
import { FX, newLed, shine } from './lumieres.js';
import { GEAR, PADS, bandAt, onReset, INCH, TV, tvSize, LED } from './gear.js';
import { PRINTERS, BRANDS } from './printers.js';
import { AMS_TYPES } from './ams.js';
import { MODELS, current } from './pieces.js';
import { PORTABLES } from './portables.js';
import { cameras, DISPLAYS, MAX_CAMS } from './cameras.js';
import { dashboards, views, address, syncScreens, placeScreens, screenOf, openScreen, reload } from './ecrans.js';
import { fixed as hung, site, ledOf, hasBoard, BOARD_Y, LAMPS, DESK, FURNITURE, MAX, plan, bake, tidy, valid, rehome, cannotStack, canShelf, second, newId, load, save, drop, adopt, fits, below, tuckedIn, present, bears, titleOf, settleOn, occupied } from './layout.js';
import { TYPES, flatTop, holds, levelName } from './racks.js';
import { setSquad, prefs, setPrefs, hasAccount } from './squad.js';
import { hass, printers as readPrinters, studioPrinters, match, duration, working, trays, studioTrays, stock, owned, toRack, toNowhere, toPrinter, toStudioPrinter, probes, printerEnvInfo, envEntities, envConfigOf, saveEnvConfig, subscribeNfc, profiles, recall, remember } from './ha.js';
import { glassMeshes, ROD } from './parts.js';
import { drawProbes, pulse, setProbeCalm } from './sondes.js';
import { roomEnvironment, label } from './textures.js';
import { tl, num, hm, lang } from './i18n.js';

const $ = s => document.querySelector(s);
const sysCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let calm = sysCalm();

// ── Rendu ───────────────────────────────────────────────────────────────────
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.AgXToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // frame() les demande : sinon l'occlusion ambiante les recalcule une seconde fois par image
scene.environment = roomEnvironment(); scene.background = new THREE.Color(0xdce8f0);
const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 200);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 2.6, maxDistance: 110, maxPolarAngle: 1.6, minAzimuthAngle: -1.15, maxAzimuthAngle: 1.6 });

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, 1, 1);
ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 16 });
ao.blendIntensity = 0.9;
// l'occlusion, calculée en petit, est agrandie sans déborder d'un objet sur l'autre : chaque point ne reprend que ses voisins de même profondeur et de même orientation
Object.assign(ao.blendMaterial.uniforms, { tDepth: { value: ao.depthTexture }, tNormal: { value: ao.normalTexture }, near: { value: camera.near }, far: { value: camera.far } });
ao.blendMaterial.fragmentShader = `
uniform float intensity, near, far; uniform sampler2D tDiffuse, tNormal; uniform highp sampler2D tDepth; varying vec2 vUv;
#include <packing>
float depth(vec2 u) { return perspectiveDepthToViewZ(textureLod(tDepth, u, 0.).r, near, far); }
vec3 normal(vec2 u) { return unpackRGBToNormal(textureLod(tNormal, u, 0.).rgb); }
void main() {
  vec2 n = vec2(textureSize(tDiffuse, 0)), p = vUv * n - .5, f = fract(p), b = (floor(p) + .5) / n; float z = depth(vUv), t = 0.; vec3 m = normal(vUv), sum = vec3(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), u = b + o / n, k = mix(1. - f, f, o); float w = (k.x * k.y + 1e-4) / (.002 + abs(depth(u) / z - 1.) + .02 * (1. - dot(normal(u), m))); sum += w * textureLod(tDiffuse, u, 0.).rgb; t += w; }
  gl_FragColor = vec4(mix(vec3(1.), sum / t, intensity), 1.);
}`;
const aoRender = ao.render.bind(ao); // le verre ne doit pas masquer l'occlusion de ce qu'il protège
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.55, 1.6); // halo des néons, écrans et ampoules
Object.assign(bloom.blendMaterial, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // garde percé le trou de la photo de profil
composer.addPass(ao); composer.addPass(bloom); composer.addPass(new OutputPass());

// ── Réglages de la pièce, gardés dans le navigateur ─────────────────────────
const LIGHTS = { jour: tl('Plein jour'), dore: tl('Fin de journée'), soir: tl('Soir') }, QUALITY = { auto: tl('Équilibrée'), haute: tl('Haute'), legere: tl('Légère') }, MOTION = { auto: tl('Selon l’appareil'), on: tl('Activées'), off: tl('Réduites') };
const roomPrefs = { wall: '', top: '', light: 'jour', quality: 'auto', motion: 'auto', bright: 1 };
try { const p = JSON.parse(localStorage.getItem('piece')) || {}; if (/^#[0-9a-f]{6}$/i.test(p.wall)) roomPrefs.wall = p.wall; if (p.bright >= 0.4 && p.bright <= 1.6) roomPrefs.bright = p.bright; for (const [k, t] of [['top', TOPS], ['light', LIGHTS], ['quality', QUALITY], ['motion', MOTION]]) if (Object.hasOwn(t, p[k])) roomPrefs[k] = p[k]; } catch { /* illisible : valeurs de départ */ }
function applyMotion() { calm = roomPrefs.motion === 'on' ? false : roomPrefs.motion === 'off' ? true : sysCalm(); setMachineCalm(calm); setProbeCalm(calm); document.documentElement.dataset.motion = roomPrefs.motion; stale = true; }
function setRoom(o, quiet) { Object.assign(roomPrefs, o); localStorage.setItem('piece', JSON.stringify(roomPrefs)); if ('wall' in o || 'top' in o) setLook(roomPrefs); if ('quality' in o) setQuality(); if ('motion' in o) applyMotion(); setLight(); drawRoom(); if (!quiet) keep(); }
const aoSize = ao.setSize.bind(ao); ao.setSize = (w, h) => { const k = roomPrefs.quality === 'haute' ? 1 : 2; aoSize(Math.ceil(w / k), Math.ceil(h / k)); ao.normalRenderTarget.setSize(w, h); ao.pdMaterial.uniforms.radius.value = 8 / k; }; // ombre douce, déjà floutée : la moitié de la définition suffit, sauf en qualité haute ; profondeur et orientation restent entières pour l'agrandir proprement
function setQuality() { const q = roomPrefs.quality, n = q === 'legere' ? 2048 : 4096; ao.enabled = bloom.enabled = q !== 'legere'; ao.updateGtaoMaterial({ samples: q === 'haute' ? 24 : 16 }); if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); }

let night = false, photo = false;
// en lancer de rayons les murs cachent réellement le ciel : l'ambiance doit être plus forte
const hasWindow = () => layout.gear.some(o => GEAR[o.type].window), setAmbient = () => { scene.environmentIntensity = ({ jour: 0.42, dore: 0.3, soir: 0.2 })[roomPrefs.light] * (photo ? hasWindow() ? 3.6 : 1.5 : 1); }; // mur plein : le jour entre déjà en direct
function setLight() {
  const l = roomPrefs.light; night = l === 'soir'; sun.visible = !night; ceiling.visible = night; ceiling.intensity = dark('plafond') ? 0 : (ceiling.userData.k ?? ceiling.intensity) * power('plafond'); sun.intensity = l === 'dore' ? 4.6 : 5.2; sun.color.set(l === 'dore' ? 0xff9a4d : 0xffdcb0); scene.background.set({ jour: 0xdce8f0, dore: 0xf3c9a0, soir: 0x0a1220 }[l]);
  setAmbient(); wire(); scene.traverse(o => { if (o.isPointLight && !o.userData.led) { o.userData.k ??= o.intensity; o.intensity = o.userData.off ? 0 : o.userData.k * (night ? 2 : 1) * (o.userData.p ?? 1); } });
  renderer.toneMappingExposure = (night ? 1.25 : l === 'dore' ? 1.18 : 1.12) * roomPrefs.bright; bloom.strength = night ? 0.34 : 0.2;
  $('#night').setAttribute('aria-pressed', night); invalidatePhoto();
}

// ── Interrupteurs : lampes, bandeaux LED, enseigne, imprimantes, armoires et décor ──
let leds = []; // bandeaux affichés : { id, s, led, on }
const dark = id => LAMPS.includes(id) ? !!layout.dark?.includes(id) : !!itemOf(layout, id)?.o.dark;
const power = id => layout.power?.[id] ?? 1;
function wire() { // chaque lumière suit son interrupteur
  const flip = (id, group, all) => { const off = dark(id), p = power(id); group?.traverse(o => { const m = o.material; if (o.isPointLight) { o.userData.off = off; o.userData.p = p; } else if (m?.emissive && (all || m.userData.lamp)) { m.userData.k ??= m.emissiveIntensity; m.emissiveIntensity = off ? 0 : m.userData.k * p; } }); };
  for (const o of [...layout.printers, ...layout.racks, ...layout.gear]) if (o.type !== 'led') flip(o.id, things.get(o.id)?.group); flip('sign', things.get('sign')?.group, true);
  leds = [...layout.gear.filter(o => gear.get(o.id)?.strip).map(o => ({ id: o.id, s: gear.get(o.id).strip, led: o.led, on: !o.dark })), ...layout.furniture.filter(f => desks.get(f.id)?.strip).map(f => ({ id: f.id, s: desks.get(f.id).strip, led: ledOf(f), on: !f.dark }))]; glimmer();
}
const glimmer = () => shine(scene, leds, calm ? 0 : time, night, photo);
const hasLamp = id => { let y = gear.get(id)?.sees === 'led' || !!gear.get(id)?.lamp || !!desks.get(id)?.strip; if (!y) things.get(id)?.group.traverse(o => { y ||= !!o.isPointLight || !!o.material?.userData.lamp ; }); return y; };
const lamps = () => ['plafond', ...[...layout.gear, ...layout.furniture, ...layout.printers, ...layout.racks].map(o => o.id), 'sign'].filter(id => id === 'plafond' || hasLamp(id));
function turn(ids, on) { // tout de suite, sans refaire l'aménagement
  for (const id of ids) if (LAMPS.includes(id)) layout.dark = [...(layout.dark || []).filter(k => k !== id), ...(on ? [] : [id])]; else { const { o } = itemOf(layout, id); if (on) delete o.dark; else o.dark = true; }
  save(layout, inHa); keep(); setLight(); drawPlan();
}

const stockWidth = () => innerWidth > 760 && !document.body.classList.contains('mini') ? 288 : 0;
function resize() {
  const w = innerWidth, h = innerHeight, side = stockWidth();
  renderer.setPixelRatio({ legere: 1, auto: Math.min(devicePixelRatio, 1.5), haute: Math.min(devicePixelRatio * 1.5, 2.5) }[roomPrefs.quality]); renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h; camera.setViewOffset(w, h, -side / 2, 0, w, h); camera.updateProjectionMatrix();
  invalidatePhoto();
}

// ── Stock ───────────────────────────────────────────────────────────────────
const fontsIn = l => l.gear.filter(o => GEAR[o.type].text).map(fontOf), inHa = !!hass(); let real = !!(inHa && stock(hass())), layout = load(inHa, inHa && owned(hass())), placed = null; // l'univers est posé avant l'aménagement, qui en reprend le style
if (inHa) Object.assign(SQUAD, { name: 'TigerTag', xp: null, tier: 'bronze' }); // jamais le profil de démo dans Home Assistant
const savedWorld = localStorage.getItem('univers'), firstWorld = WORLDS[savedWorld] ? savedWorld : 'classique'; setWorld(firstWorld, SQUAD.tier); await loadFonts(fontsIn(layout)); placed = setLayout(layout, plan(layout));
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1), slotById = new Map(slots.map(s => [s.id, s]));
const spools = [], taken = new Set(inHa ? [] : SPOOLS.map(d => d.slot)); // dans Home Assistant : les bobines de l'utilisateur ou rien, jamais celles de la démo
const spare = () => real ? slots.find(x => x.pile && !taken.has(x.id)) || null : slots.find(x => x.pile && !taken.has(x.id)) || slots.find(x => !x.ams && !x.locked && !taken.has(x.id)); // une bobine dont l'AMS a disparu n'est jamais perdue
if (!inHa) spools.push(...SPOOLS.map(d => { const slot = slotById.has(d.slot) ? d.slot : spare().id; taken.add(slot); const s = new Spool({ ...d, slot }); scene.add(s.group); return s; }));
const at = id => spools.find(s => s.data.slot === id);
const zoneOf = s => slotById.get(s.data.slot).zone;

let selected = null, dragging = null;
const beneath = (s, sl) => slots.filter(o => o.pile === sl.pile && o.level < sl.level).map(o => at(o.id)).filter(o => o && o !== s && o !== selected && o !== dragging); // bobines réellement dessous
const thick = s => 2 * (HALF + (s.flanged ? 0.049 : 0.024));
const reachable = sl => !sl.level || slots.every(o => o.pile !== sl.pile || o.level >= sl.level || (at(o.id) && at(o.id) !== dragging)); // jamais de bobine en l'air
function restPose(s, sl = slotById.get(s.data.slot)) {
  const p = sl.base.clone(), q = new THREE.Quaternion();
  if (sl.pile) { // calculée comme au mur du fond, puis tournée avec son meuble
    const under = beneath(s, sl), t = thick(s), j = under.length; let a = 0;
    if (sl.lean && sl.level) { // seconde d'un duo : un bord sur la table, l'autre sur la première ; à plat si la première est sortie
      if (j) { const o = under[0], h = thick(o), d = Math.min(1.45, s.radius * 1.6); a = Math.asin(h / d); p.x += sl.lean * (o.radius + (d - s.radius) * Math.cos(a) + Math.sin(a) * t / 2); p.y += Math.sin(a) * s.radius + Math.cos(a) * t / 2; }
      else { p.x += sl.lean * 1.3; p.y += t / 2; }
    } else { p.x += [0, 0.05, -0.04][j]; p.z += [0, -0.04, 0.05][j]; p.y += under.reduce((y, o) => y + thick(o), t / 2); }
    q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2 - sl.lean * a)); if (sl.side) { p.sub(sl.base).applyAxisAngle(UP, sl.side).add(sl.base); q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, sl.side)); }
  } else if (sl.stand) { p.y += s.radius; q.setFromEuler(new THREE.Euler(0, sl.yaw, 0)); } // debout dans un appareil
  else if (sl.flat) { p.y += HALF + (s.flanged ? 0.049 : 0.024); q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)); }
  else { p.y += sl.ams ? axisHeight(sl, s.radius) : liftOn(s.radius, sl.half, ROD); if (sl.yaw) q.setFromEuler(new THREE.Euler(0, sl.yaw, 0)); }
  return { p, q };
}
function outPose(s, sl = slotById.get(s.data.slot)) { // bobine présentée devant son emplacement
  const p = restPose(s, sl).p.add(sl.out);
  return { p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (sl.side || 0) - 0.75, 0)) };
}
spools.forEach(s => { const { p, q } = restPose(s); s.group.position.copy(p); s.group.quaternion.copy(q); s.path = null; });

function travel(s, points, q, ms) {
  s.path = { curve: new THREE.CatmullRomCurve3([s.group.position.clone(), ...points], false, 'centripetal'), q0: s.group.quaternion.clone(), q, t: 0, ms: calm ? 1 : ms };
  invalidatePhoto();
}
const home = s => { const r = restPose(s), sl = slotById.get(s.data.slot); travel(s, sl.zone === 'table' && !sl.under ? [r.p.clone().add(new THREE.Vector3(0, 1.6, 0)), r.p] : [outPose(s).p, r.p], r.q, 900); };

let matches = null, target = null, toastT = 0;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };

// une pile se tasse quand on en retire une bobine : plus de trou dans les places, et chacune rejoint sa hauteur
function compact() {
  const free = {}; for (const sl of slots) if (sl.pile) { const s = at(sl.id); free[sl.pile] ??= []; if (!s) free[sl.pile].push(sl.id); else if (free[sl.pile].length) { s.data.slot = free[sl.pile].shift(); free[sl.pile].push(sl.id); } }
}
function settle() {
  for (const s of spools) {
    if (s === selected || s === dragging || !slotById.get(s.data.slot).pile) continue;
    const r = restPose(s), end = s.path ? s.path.curve.points.at(-1) : s.group.position, q = s.path ? s.path.q : s.group.quaternion;
    if (end.distanceTo(r.p) > 0.01 || q.angleTo(r.q) > 0.01) travel(s, [r.p], r.q, 500);
  }
}
function select(s, fly = true) {
  if (selected && selected !== s) home(selected);
  selected = s; if (s) { showPlan(false); $('#squad').hidden = true; } $('#card').hidden = !s; renderList(); shade();
  if (!s) return;
  if (!slotById.get(s.data.slot).ams) s.body.rotation.x = 0; // logo de la puce à l'endroit
  const o = outPose(s); travel(s, [o.p], o.q, 800); fillCard();
  if (fly) flyTo(o.p.clone().add(slotById.get(s.data.slot).side ? new THREE.Vector3(13, 1.0, 1.6) : new THREE.Vector3(1.6, 1.0, 13)), o.p);
}

// Règles TigerTag : slot bloqué refusé ; une bobine n'a qu'un seul emplacement ; deux bobines de rack s'échangent.
// Dans HA, le déplacement part vers TigerTag ; s'il est refusé, tout revient en place.
const inRack = sl => sl && !sl.ams && sl.zone !== 'table', noTag = s => s.data.id.startsWith('ams:'), entityOf = {}, studioOf = {};
const brandOfPrinter = key => Object.entries(BRANDS).find(([, list]) => Object.hasOwn(list, key))?.[0] || '';
const printerSpecs = () => placed.printers.map(p => ({ model: PRINTERS[p.printer].name, brand: brandOfPrinter(p.printer), models: Object.values(BRANDS[brandOfPrinter(p.printer)] || {}).map(t => t.name), ha: layout.printers.find(o => o.id === p.id)?.ha || '' }));
let pending = 0, lowStock = LOW_STOCK, hiddenSpools = [], lastFound = [];
const tables = () => { try { return JSON.parse((localStorage.getItem('tables-ha') || '{}').replaceAll('"table:0"', '"table:g1"')); } catch { return {}; } }; // table:0 : l'ancienne balance
const saveTables = () => { if (real) localStorage.setItem('tables-ha', JSON.stringify(Object.fromEntries(spools.filter(o => o.data.slot.startsWith('table')).map(o => [o.data.id, o.data.slot])))); }; // place sur les tables : TigerTag ne la connaît pas, le navigateur la retient
function why(s, sl) { // raison d'un refus, ou rien
  if (sl.locked) return tl`${sl.label} est bloqué`;
  if (!real) return '';
  if (noTag(s)) return tl('Cette bobine n’a pas de fiche TigerTag : elle ne peut pas être déplacée d’ici');
  if (inRack(sl) && !layout.racks.find(r => r.id === sl.zone)?.tt) return tl('Ce rangement n’existe pas dans TigerTag : crée-le d’abord dans TigerTag Studio');
  if (sl.ams && !entityOf[sl.id] && !studioOf[sl.id]) return tl('Cette imprimante n’est pas reliée à Home Assistant');
  return '';
}
const homeOf = (occ, s) => { const h = slotById.get(occ.data.from), o = h && at(h.id); return h && !h.locked && (!o || o === s) ? h : null; }; // place de rack où retourne une bobine remplacée dans l'imprimante, comme dans l'intégration
function move(s, id, sure, profile) {
  const sl = slotById.get(id), prev = slotById.get(s.data.slot); if (!sl || s.data.slot === id) return false;
  const no = why(s, sl); if (no) { toast(no); return false; }
  const occ = at(id); if (sl.ams && !sure) { ask(s, sl, occ); return false; }
  const swap = occ && inRack(sl) && inRack(prev), back = occ && sl.ams && homeOf(occ, s);
  if (occ) {
    const free = swap ? prev : back || slots.find(x => x.pile && !at(x.id));
    if (real && noTag(occ)) remove(occ); // filament déclaré par l'imprimante : la bobine TigerTag le remplace
    else { if (!free) { toast(tl('Plus de place sur les tables')); return false; } occ.data.slot = free.id; occ.data.from = undefined; }
  }
  s.data.slot = id; s.data.from = sl.ams ? (inRack(prev) ? prev.id : s.data.from) : undefined; s.data.where = undefined;
  if (occ && spools.includes(occ)) { occ.build(); home(occ); } if (prev.ams || sl.ams) s.build();
  toast(!occ || !spools.includes(occ) ? `${s.data.name} → ${sl.label}` : swap ? tl`Échange : ${s.data.name} ↔ ${occ.data.name}` : back ? `${s.data.name} → ${sl.label}. ${occ.data.name} → ${back.label}` : tl`${s.data.name} → ${sl.label}. ${occ.data.name} posée sur une table`);
  refresh(); if (real) send(s, sl, prev, swap && occ, profile); return true;
}
async function send(s, sl, prev, swapped, profile) {
  saveTables(); keep();
  if (sl.zone === 'table' && prev.zone === 'table') return;
  pending++;
  try {
    if (sl.ams) { if (entityOf[sl.id]) await toPrinter(s.data.id, entityOf[sl.id], profile); else if (studioOf[sl.id]) await toStudioPrinter(s.data.id, studioOf[sl.id]); }
    else if (inRack(sl)) await toRack(s.data.id, sl.id); else await toNowhere(s.data.id);
    if (swapped) await toRack(swapped.data.id, prev.id);
  } catch (e) { toast(tl`Déplacement refusé : ${e?.message || tl('erreur de Home Assistant')}`); told = ''; }
  pending--;
}
// Avant de charger une imprimante : demander
function ask(s, sl, occ) {
  const d = s.data, m = machines.find(m => sl.id.startsWith(`ams:${m.id}:`)), prev = slotById.get(d.slot), lines = [], hasProf = !real || !!entityOf[sl.id];
  $('#a-title').textContent = sl.label; $('#a-swatch').style.background = css(d); $('#a-name').textContent = `${d.name} · ${d.material}`; $('#a-sub').textContent = `${d.brand} · ${d.weight} g`;
  if (occ) lines.push(noTag(occ) ? tl`L’imprimante y déclare ${occ.data.name} : ce réglage sera remplacé.` : homeOf(occ, s) ? tl`${occ.data.name} en sortira et retournera à sa place : ${homeOf(occ, s).label}.` : tl`${occ.data.name} en sortira et sera posée sur une table.`);
  if (inRack(prev)) lines.push(tl`Sa place ${prev.label} restera marquée par un fantôme.`);
  if (real) lines.push(hasProf ? tl`Matière, couleur et températures seront envoyées à ${m.name}, avec ce profil.` : tl`L’emplacement sera enregistré dans Tiger Studio.`);
  const busy = working(m.live) && m.real === `${m.slots.find(x => sl.id === `ams:${m.id}:${x.unit}:${x.tray}`)?.unit}:${sl.id.split(':').at(-1)}`;
  $('#a-warn').hidden = !busy; $('#a-prof-wrap').hidden = !hasProf; $('#a-text').replaceChildren(...lines.map(textContent => el('li', { textContent })));
  $('#a-ok').onclick = () => { $('#ask').close(); if (spools.includes(s) && move(s, sl.id, true, hasProf ? chosen($('#a-profile')) : null)) { if (selected === s) { selected = null; $('#card').hidden = true; } home(s); renderList(); } };
  if (hasProf) listProfiles($('#a-profile'), s, sl.id); $('#ask').showModal();
}

// ── Interface ───────────────────────────────────────────────────────────────
const FILTERS = [
  ['all', tl('Tout'), () => true],
  ['low', tl('Stock faible'), d => d.weight < lowStock && !d.id.startsWith('ams:')],
  ['fav', tl('★ Favoris'), d => !!d.fav],
  ['loose', tl('Non rangées'), d => d.slot.startsWith('table')],
  ['ams', tl('Dans l’AMS'), d => d.slot.startsWith('ams') && !d.slot.includes(':ext:')],
];
let filter = 0, matFilter = '', placeFilter = '';
FILTERS.forEach(([k, n], i) => { const b = document.createElement('button'); b.dataset.filter = k; b.textContent = n; b.onclick = () => { filter = i; refresh(); }; $('#filters').append(b); });
{ const b = document.createElement('button'); b.id = 'f-color'; b.textContent = tl('✕ Couleur'); b.hidden = true; b.onclick = () => { zone = null; refresh(); }; $('#filters').append(b); }
$('#f-mat').onchange = e => { matFilter = e.target.value; refresh(); };
$('#f-rack').onchange = e => { placeFilter = e.target.value; refresh(); };
// Nuancier : les mêmes règles que la barre de couleurs de la vue Racks
let zone = null; // { mode: 'hue' ou 'mono', a, b } de 0 à 1
const hsl = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2, h = !d ? 0 : M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: (Math.round(h * 60) + 360) % 360, s: d ? Math.round(d / (1 - Math.abs(2 * l - 1)) * 100) : 0, l: Math.round(l * 100) }; };
const colorsOf = d => d.colors || [d.color], grey = c => c.s < 16 || c.l < 8 || c.l > 95;
const inZone = d => !zone || colorsOf(d).map(hsl).some(c => zone.mode === 'mono' ? c.s <= 22 && c.l >= (1 - zone.b) * 100 - 4 && c.l <= (1 - zone.a) * 100 + 4 : !grey(c) && c.h >= zone.a * 360 && c.h <= zone.b * 360);
// Écrans des appareils : redessinés seulement quand leur contenu change
const printerInfo = m => { const l = m.live, on = !m.hs && (!l || working(l)), pct = m.hs ? null : l ? on ? l.pct ?? 0 : 0 : Math.round(m.progress * 100), left = !on ? null : l ? l.left : Math.round((1 - m.progress) * 180), end = left === null ? null : new Date(Date.now() + left * 60000); return { name: m.name, status: m.hs || l?.status || 'Impression', bad: !!m.hs, running: on, pct, left: left === null ? '' : duration(left), end: end && hm(end), layers: !on ? '' : l ? l.layers ? `${l.layer ?? 0} / ${l.layers}` : '' : `${m.at} / ${m.piece.layers}`, nozzle: m.hs ? null : l ? l.nozzle : '220 °C', bed: m.hs ? null : l ? l.bed : '55 °C', chamber: m.hs ? null : l?.chamber }; };
const sheet = d => d && { name: d.name, brand: d.brand, material: d.material, color: d.color, colors: d.colors, weight: d.weight, cap: d.cap, unknown: d.unknown, nozzle: d.nozzle, bed: d.bed, img: d.img, fond: css(d) };
const closest = (o, list, on, away) => [...list].sort((a, b) => (on(b) === o.on) - (on(a) === o.on) || away(a) - away(b))[0], gap = (o, x, z) => Math.hypot(x - o.x, z - o.z); // d'abord sur le même meuble, puis le plus proche dans la pièce
function screens() {
  const laptops = [...gear.values()].filter(g => g.sees === 'dash'), on = laptops.filter(g => !g.o.off), pcs = on.filter(g => g.o.on !== 'mur'), lit = pcs.length ? pcs : on; laptops.forEach(g => { g.card = null; }); // une télé murale ne sert que sans ordinateur allumé
  for (const { o } of gear.values()) { const d = o.type.startsWith('pod') && at(`table:${o.id}`)?.data, pc = d && closest(o, lit, g => g.o.on, g => gap(o, g.o.x, g.o.z ?? -4)); if (pc) pc.card ??= sheet(d); } // TigerPOD : la fiche s'affiche sur l'ordinateur voisin
  if (syncScreens(gear, real ? hass() : null)) stale = true;
  if (inside) openScreen(screenOf(inside.id) ? inside.id : null);
  for (const m of machines) if (m.pad) { const s = m.pad.sees === 'printers' ? { printers: machines.map(printerInfo) } : printerInfo(m), key = JSON.stringify(s); if (key !== m.pad.told) { m.pad.told = key; m.pad.screen.userData.draw(s); stale = true; } }
  for (const g of gear.values()) {
    if (!g.screen || g.sees === 'dash') continue; let s = null; const o = g.o;
    if (g.sees === 'spool') s = { spool: sheet(at(`table:${o.id}`)?.data) };
    if (g.sees === 'printer') { const m = machines.find(m => m.id === o.printer) || closest(o, machines, m => placed.printers.find(p => p.id === m.id).on, m => Math.min(...slots.filter(q => q.ams && q.own === m.id).map(q => gap(o, q.base.x, q.base.z)), gap(o, m.group.position.x, m.group.position.z))); s = m ? { printer: m.name, slots: m.slots.map(q => { const d = at(`ams:${m.id}:${q.unit}:${q.tray}`)?.data; return { unit: q.unit, ext: !!q.ext, label: q.ext ? 'EXT' : 'ABCD'[q.unit] + (q.tray + 1), color: d?.color, material: d?.material, brand: d?.brand }; }) } : { slots: [] }; }
    if (g.sees === 'printers') s = { view: o.view, printers: machines.map(printerInfo) };
    if (g.sees === 'swatch') s = { zone, found: zone ? spools.filter(q => inZone(q.data)).length : 0 };
    const key = JSON.stringify(s); if (key !== g.told) { g.told = key; g.screen.userData.draw(s); stale = true; }
  }
}
// recherche, filtre ou nuancier : les bobines trouvées gardent leur couleur, les autres se grisent, comme en vue Racks
const shade = () => { for (const s of spools) s.dim(!!matches && s !== selected && !matches.includes(s)); phantoms.forEach(m => { m.visible = !photo && (!matches || matches.includes(m.userData.spool)); }); };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const css = d => d.colors ? `linear-gradient(135deg, ${d.colors.join(',')})` : d.color;

const blocks = () => [...racks.values()].flatMap(r => r.blocks), blockAt = () => { const o = ray.intersectObjects(blocks().filter(b => b.visible), true)[0]?.object; return o ? o.parent.userData.slot : null; };
function syncSubfilters() {
  const hasFav = spools.some(s => s.data.fav);
  const favBtn = $('#filters [data-filter="fav"]'); if (favBtn) favBtn.hidden = !hasFav;
  if (!hasFav && FILTERS[filter]?.[0] === 'fav') filter = 0;
  const mats = [...new Set(spools.map(s => s.data.material).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  if (matFilter && !mats.includes(matFilter)) matFilter = '';
  const mKey = JSON.stringify([mats, matFilter]);
  if ($('#f-mat').dataset.key !== mKey) { $('#f-mat').dataset.key = mKey; $('#f-mat').replaceChildren(new Option(tl('Toutes matières'), ''), ...mats.map(m => new Option(m, m, false, m === matFilter))); }
  const places = [...layout.racks.map(r => [`r:${r.id}`, r.name]), ...machines.map(m => [`m:${m.id}`, m.name])];
  if (placeFilter && !places.some(([k]) => k === placeFilter)) placeFilter = '';
  const pKey = JSON.stringify([places, placeFilter]);
  if ($('#f-rack').dataset.key !== pKey) { $('#f-rack').dataset.key = pKey; $('#f-rack').replaceChildren(new Option(tl('Tous lieux'), ''), ...places.map(([k, n]) => new Option(n, k, false, k === placeFilter))); }
}
const inPlace = d => !placeFilter || (placeFilter.startsWith('r:') ? slotById.get(d.slot)?.zone === placeFilter.slice(2) : d.slot.startsWith(`ams:${placeFilter.slice(2)}:`));
function refresh() {
  blocks().forEach(b => { b.visible = !at(b.userData.slot.id); }); // une bobine posée là malgré tout reste visible
  compact(); drawPhantoms(); drawWarns(); syncSubfilters();
  const q = plain($('#search').value.trim());
  matches = q || filter || matFilter || placeFilter || zone ? spools.filter(s => FILTERS[filter][2](s.data) && (!matFilter || s.data.material === matFilter) && inPlace(s.data) && inZone(s.data) && plain(`${s.data.name} ${s.data.brand} ${s.data.material} ${s.data.where || slotById.get(s.data.slot).label}`).includes(q)) : null;
  [...$('#filters').children].forEach((b, i) => { if (i < FILTERS.length) b.setAttribute('aria-pressed', i === filter); });
  const known = [...spools.filter(s => !noTag(s)).map(s => s.data), ...hiddenSpools], kg = known.reduce((a, d) => a + d.weight, 0) / 1000, low = known.filter(d => d.weight < lowStock).length; // le filament déclaré par la seule imprimante n'est pas du stock
  $('#totals').textContent = tl`${known.length} bobines · ${num(kg, 1)} kg · ${low} en stock faible`;
  const hn = $('#hidden-note'); hn.hidden = !hiddenSpools.length;
  if (hiddenSpools.length) hn.textContent = hiddenSpools.length > 1 ? tl`⚠ +${hiddenSpools.length} bobines non affichées (tables pleines : ajoute une table ou un carton)` : tl`⚠ +1 bobine non affichée (tables pleines : ajoute une table ou un carton)`;
  $('#f-color').hidden = !zone; screens();
  renderList(); if (selected) fillCard(); shade(); invalidatePhoto();
}
// Fantômes : la place de rack quittée par une bobine chargée dans une imprimante
let phantoms = [];
function drawPhantoms() {
  phantoms.forEach(m => { scene.remove(m); m.material.dispose(); glassMeshes.splice(glassMeshes.indexOf(m), 1); });
  phantoms = spools.filter(s => s.data.from && slotById.get(s.data.slot).ams && slotById.has(s.data.from) && !at(s.data.from)).map(s => {
    const m = new THREE.Mesh(phantomGeo, new THREE.MeshStandardMaterial({ color: s.data.color, roughness: 0.6, transparent: true, opacity: 0.5, depthWrite: false })), r = restPose({ radius: 1, flanged: true }, slotById.get(s.data.from));
    m.position.copy(r.p); m.quaternion.copy(r.q); Object.assign(m.userData, { spool: s, rest: r.p, slot: slotById.get(s.data.from) }); m.visible = !photo; scene.add(m); glassMeshes.push(m); return m;
  });
}
// Bobine incohérente : un ⚠ au-dessus de l'emplacement où l'imprimante voit autre chose que la bobine TigerTag
const isWrong = s => !!s.data.mismatch && (!!s.data.where || !!slotById.get(s.data.slot)?.ams), placeOf = s => s.data.where || slotById.get(s.data.slot).label;
let warns = [], warnTex = null;
const warnSpot = sl => restPose({ radius: 1, flanged: true }, sl).p.add(new THREE.Vector3(0, 1.75, 0));
function drawWarns() {
  warnTex ??= label(128, 128, c => { c.lineJoin = 'round'; c.beginPath(); c.moveTo(64, 20); c.lineTo(112, 104); c.lineTo(16, 104); c.closePath(); c.shadowColor = '#f59e0b'; c.shadowBlur = 14; c.lineWidth = 14; c.strokeStyle = c.fillStyle = '#f59e0b'; c.stroke(); c.shadowBlur = 0; c.fill(); c.fillStyle = '#14181a'; c.fillRect(58, 44, 12, 32); c.fillRect(58, 84, 12, 12); });
  warns.forEach(m => { scene.remove(m); m.material.dispose(); glassMeshes.splice(glassMeshes.indexOf(m), 1); });
  warns = spools.filter(s => isWrong(s) && slotById.get(s.data.slot).ams).map(s => { // toujours visible, même derrière un couvercle
    const sl = slotById.get(s.data.slot), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: warnTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = 10; Object.assign(m.userData, { slot: sl, spool: s }); m.position.copy(warnSpot(sl)); m.scale.setScalar(0.85); m.material.color.setRGB(1.6, 0.9, 0.3); m.visible = !photo; scene.add(m); glassMeshes.push(m); return m;
  });
}
// ce que l'imprimante voit, avec sa couleur, puis les bobines en stock qui iraient
function wrongInfo({ material, color, suggestions }) {
  const seen = el('span', { className: 'seen', textContent: tl`L’imprimante voit ${material}` }); if (color) { const i = el('i', { title: color }); i.style.background = color; seen.append(i); }
  return [seen, ...(suggestions?.length ? [el('small', { textContent: tl('En stock :') }), ...suggestions.map(x => { const b = el('button', { textContent: `${x.name} · ${x.material} · ${Math.round(x.weight ?? 0)} g${x.match ? '' : ` (${tl('autre couleur')})`}`, onclick: () => { const s = spools.find(s => s.data.id === x.uid); if (s) select(s); } }); b.style.borderLeft = `10px solid ${x.color}`; return b; })] : [])];
}
const phantomAt = () => ray.intersectObjects(phantoms, false)[0]?.object.userData.spool || null; // après pick(), qui oriente le rayon
// bulle au survol, comme en vue Racks
function showTip(s, ghost, e) {
  const t = $('#tip'); t.hidden = !s; if (!s) return;
  const d = s.data, cap = d.cap || 1000, pct = Math.min(100, Math.round(d.weight / cap * 100)), place = d.where || slotById.get(d.slot).label;
  if (t.dataset.key !== d.id + ghost + d.weight + place) {
    t.dataset.key = d.id + ghost + d.weight + place;
    const pic = d.img ? el('img', { src: d.img, alt: '' }) : el('i'); if (!d.img) pic.style.background = css(d);
    const bar = el('i'); bar.style.width = `${pct}%`; if (d.weight < lowStock) bar.className = 'low';
    t.replaceChildren(pic, el('div', {}, el('b', { textContent: d.brand }), el('span', { textContent: `${d.material} · ${d.name}` }), el('small', { textContent: ghost ? tl`Sa place. Elle est dans ${place}` : place }), ...(d.unknown ? [el('span', { textContent: tl('Poids inconnu') })] : [el('span', { textContent: `${d.weight} / ${cap} g · ${pct} %` }), el('div', { className: 'bar' }, bar)])));
  }
  t.style.left = `${Math.min(innerWidth - 260, e.clientX + 16)}px`; t.style.top = `${Math.min(innerHeight - 130, e.clientY + 16)}px`;
}
const signAt = () => { const o = ray.intersectObjects(machines.filter(m => m.sign).map(m => m.sign), true)[0]?.object; return o ? machines.find(m => m.sign === o.parent) : null; };
function showWhy(m, e) { const t = $('#tip'); t.hidden = false; t.dataset.key = ''; t.replaceChildren(el('div', {}, el('b', { textContent: m.name }), el('span', { textContent: m.live.why || tl('Vérifier l’imprimante') }))); t.style.left = `${Math.min(innerWidth - 260, e.clientX + 16)}px`; t.style.top = `${Math.min(innerHeight - 130, e.clientY + 16)}px`; }
function renderList() {
  $('#list').replaceChildren(...(matches || spools).map(s => {
    const d = s.data, li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('span'), g = document.createElement('b'), sm = document.createElement('small');
    i.style.background = css(d); n.textContent = `${d.name} · ${d.material}`; g.textContent = noTag(s) ? '?' : `${d.weight} g`; sm.textContent = d.where || slotById.get(d.slot).label;
    b.append(i, n, g, sm); b.className = d.weight < lowStock && !noTag(s) ? 'low' : ''; b.setAttribute('aria-current', s === selected); b.onclick = () => select(s === selected ? null : s); li.append(b); return li;
  }));
  if (matches && !matches.length) $('#list').textContent = tl('Aucune bobine ne correspond.');
}
function fillCard() {
  const d = selected.data, g = document.createElement('small');
  $('#c-swatch').style.background = css(d); $('#c-name').textContent = d.name; $('#c-sub').textContent = `${d.brand} · ${d.material}${d.fake ? ` · ${tl('poids fictif')}` : ''}`;
  const cap = d.cap || 1000; g.textContent = ' ' + tl`g sur ${cap}`; $('#c-weight').replaceChildren(String(d.weight), g); $('#c-range').max = cap; $('#c-range').value = d.weight; $('#c-img').hidden = !d.img; if (d.img) $('#c-img').src = d.img;
  const back = d.from && slotById.get(d.from); $('#c-back').hidden = !back || !!at(d.from); if (back) $('#c-back').textContent = tl`Remettre à sa place : ${back.label}`;
  const wrong = isWrong(selected); $('#c-wrong').hidden = !wrong; $('#c-wrong').replaceChildren(...(wrong ? [el('b', { textContent: `⚠ ${tl`Bobine incohérente : ${placeOf(selected)}`}` }), ...wrongInfo(d.mismatch)] : []));
  if (d.unknown) $('#c-weight').textContent = tl('Poids inconnu'); $('#c-range').disabled = real; $('#c-slot').disabled = real && noTag(selected);
  const loaded = slotById.get(d.slot).ams && !noTag(selected) && (!real || !!entityOf[d.slot]); $('#c-prof').hidden = !loaded; if (loaded) listProfiles($('#c-profile'), selected, d.slot); $('#c-nozzle').textContent = d.nozzle + ' °C'; $('#c-bed').textContent = d.bed + ' °C';
  $('#c-slot').replaceChildren(...slots.filter(s => !s.locked && (s.id === d.slot || (!at(s.id) && reachable(s) && !why(selected, s)))).map(s => new Option(s.label, s.id, false, s.id === d.slot)));
}
// Profils proposés par l'imprimante, classés par l'intégration : le dernier utilisé en tête, puis les conseillés
async function listProfiles(sel, s, slot) {
  const key = `${s.data.id}|${slot}`, d = s.data; if (sel.dataset.key === key) return; sel.dataset.key = key; sel.list = []; sel.disabled = true; sel.replaceChildren(new Option(tl('Chargement…')));
  let list = [], no = tl('Aucun profil reçu'); try { list = real ? await profiles(d.id, entityOf[slot]) : [`${d.brand} ${d.material}`, `Generic ${d.material}`, `Bambu ${d.material}`].map(name => ({ name })); } catch (e) { no = tl('Profils indisponibles'); console.warn(e); }
  if (sel.dataset.key !== key) return; sel.list = list; sel.disabled = !list.length; $('#c-send').disabled = !$('#c-profile').list?.length; if (!list.length) sel.dataset.key = '';
  sel.replaceChildren(...(list.length ? list.map((p, i) => new Option(`${p.name || p.tray_info_idx}${p.saved ? ` ${tl('(dernier utilisé)')}` : i ? '' : ` ${tl('(conseillé)')}`}`, i)) : [new Option(no)]));
}
const chosen = sel => sel.list?.[sel.value];
$('#c-send').onclick = async e => {
  const s = selected, b = e.target, p = chosen($('#c-profile')), sl = slotById.get(s.data.slot); if (!p) return; b.disabled = true; b.textContent = tl('Envoi…');
  try { if (real) await toPrinter(s.data.id, entityOf[sl.id], p); toast(real ? tl`${p.name} envoyé : ${sl.label}` : tl`${p.name} envoyé : ${sl.label} (démo)`); $('#c-profile').dataset.key = ''; if (real && selected === s) fillCard(); } catch (err) { toast(tl`Envoi refusé : ${err?.message || tl('erreur de Home Assistant')}`); }
  b.disabled = false; b.textContent = tl('Renvoyer à l’imprimante');
};
$('#c-range').oninput = e => { selected.data.weight = +e.target.value; selected.build(); refresh(); };
const place = id => { const s = selected; if (move(s, id)) { selected = null; $('#card').hidden = true; home(s); renderList(); flyZone(slotById.get(id).gear ? `gear:${id.slice(6)}` : zoneOf(s)); } else fillCard(); };
$('#c-slot').onchange = e => place(e.target.value); $('#c-back').onclick = () => place(selected.data.from);
$('#a-no').onclick = () => $('#ask').close();
$('#close').onclick = () => select(null);
$('#search').oninput = refresh;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#ask').open) { if (inside) leave(); else if (!$('#menu').inert) openMenu(false); else if (carry) dropCarry(false); else if (photo) setPhoto(false); else if (!$('#squad').hidden) { showSquad(false); unzoom(); } else if (!$('#plan').hidden) showPlan(false); else if (selected) select(null); else unzoom(); } });

const v = new THREE.Vector3(), screen = p => { v.copy(p).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; };

// photo de profil : l'image web suit le disque percé de l'affiche, avec la même perspective
const me = $('#me'), mat = new THREE.Matrix4(), flat = new THREE.Matrix4();
function placeMe() {
  const f = signFace(), on = !!f && v.setFromMatrixPosition(f.matrixWorld).project(camera).z < 1; me.hidden = !on; if (!on) return;
  const k = f.userData.face / 128, W = innerWidth / 2, H = innerHeight / 2; mat.set(W, 0, 0, W, 0, -H, 0, H, 0, 0, 0, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(f.matrixWorld).multiply(flat.set(k, 0, 0, -128 * k, 0, -k, 0, 128 * k, 0, 0, 1, 0, 0, 0, 0, 1));
  const n = mat.elements; n[2] = n[6] = n[14] = 0; n[10] = 1; // une matrice aplatie ne serait pas affichée
  me.style.transform = `matrix3d(${n.map(x => +x.toFixed(8)).join(',')})`; me.style.zIndex = photo ? 2 : 0; me.style.filter = photo && night ? 'brightness(.6)' : 'saturate(.88) brightness(.94)';
}

// ── Caméra ──────────────────────────────────────────────────────────────────
const VIEWS = {
  table: [[2, 14, 20], [2.5, 8, 0.6]], squad: [[11.5, 15.4, 17], [14.4, 15.1, -4]],
};
let cam = null;
// ── Univers et niveau TigerSquad ────────────────────────────────────────────
for (const [id, w] of Object.entries(WORLDS)) $('#world').append(new Option(w.name, id));
for (const [id, t] of Object.entries(TIERS)) $('#tier').append(new Option(tl`Niveau ${t.name}`, id));
$('#world').value = firstWorld; $('#tier').value = SQUAD.tier; $('#s-tier').hidden = inHa; $('#note').hidden = real; if (inHa && !real) $('#note').textContent = tl('TigerTag n’a pas encore répondu. L’atelier se remplira tout seul.');
function dress() { setWorld($('#world').value, $('#tier').value); arrange(structuredClone(layout), null, null, 'soft'); } // chaque univers a son décor : les places sont revues autour
$('#world').onchange = () => { localStorage.setItem('univers', $('#world').value); dress(); keep(); };
$('#tier').onchange = dress;
// clic sur l'affiche : style et photo
function drawSquad() { $('#s-style').value = prefs.style; $('#s-photo').replaceChildren(...(hasAccount() ? [new Option(tl('Ma photo TigerTag'), 'compte')] : []), new Option(tl('Le tigre'), 'demo')); $('#s-photo').value = prefs.photo; if (!$('#s-photo').value) $('#s-photo').value = 'demo'; }
function showSquad(on) { if (on) { if (selected) select(null); showPlan(false); drawSquad(); } $('#squad').hidden = !on; }
const redraw = () => { drawSign($('#tier').value); drawSquad(); setLight(); invalidatePhoto(); };
$('#s-style').onchange = e => { setPrefs({ style: e.target.value }); redraw(); };
$('#s-photo').onchange = e => { setPrefs({ photo: e.target.value }); redraw(); };
$('#s-close').onclick = () => showSquad(false);
// panneau Stock réduit : la vue 3D reprend toute la largeur
function setMini(on) { document.body.classList.toggle('mini', on); localStorage.setItem('stock-reduit', on ? '1' : ''); $('#mini').textContent = on ? tl('Ouvrir') : tl('Réduire'); $('#mini').setAttribute('aria-expanded', !on); resize(); }
$('#mini').onclick = () => setMini(!document.body.classList.contains('mini'));
function flyTo(pos, tgt) {
  const fit = Math.max(1, 1.5 / ((innerWidth - stockWidth()) / innerHeight)); // recule sur écran étroit
  const p = pos.clone().sub(tgt).multiplyScalar(fit).add(tgt);
  cam = { p0: camera.position.clone(), t0: controls.target.clone(), p, t: tgt.clone(), k: 0, ms: calm ? 1 : 1300 };
}
// De face, un peu au-dessus. Un objet pivoté de plus de 60° se regarde depuis la pièce : sinon un mur ou son voisin serait devant
const faceOf = (o, x, y, z, d) => { const a = (o.turn || 0) * Math.PI / 180, k = Math.cos(a) < 0.5 ? 0 : a; return [[x + Math.sin(k) * d, y + d * 0.1, z + Math.cos(k) * d], [x, y, z]]; };
const swing = ([p, t]) => [[p[0] > t[0] ? 2 * t[0] - p[0] : p[0], p[1], p[2]], t].map(([x, y, z]) => [z - 10, y, -x]); // vue calculée dans le repère du mur gauche ; la caméra reste du côté de la pièce
const seen = (q, fn) => q.loc ? swing(fn({ ...q, ...q.loc })) : fn(q);
function viewOf(z) {
  if (z === 'all') { const e = placed.shift, k = 1 + e / 34; if ([...placed.furniture, ...placed.racks, ...placed.gear].some(q => q.loc) || placed.signSide || placed.boardSide) { const u = Math.max(0, ...[...placed.furniture, ...placed.racks, ...placed.gear].filter(q => q.loc || (q.x < -4 && GEAR[q.type]?.floor)).map(q => q.z - 22)); return [[34 + e * 0.7 + u * 0.7, 24 + u * 0.25, 46 * k + 4 + u * 0.5], [2 + e / 2 - u * 0.15, 9, 5 + u * 0.4]]; } // le mur gauche sert : vue de trois quarts, plus large s'il sert loin
    return [[11 + e * 0.52, 10.2 + 5 * k, 45 * k - 1], [3 + e / 2, 10.2, -1]]; }
  const g0 = z.startsWith('gear:') && placed.gear.find(o => o.id === z.slice(5)); if (g0) return seen(g0, a => { if (a.on === 'mur') { const [w, h] = GEAR[a.type].size(a), d = Math.max(w, h * 1.6) * 1.5 + 2; return [[a.x + d * 0.15, a.y - d * 0.1, d - 4], [a.x, a.y, -4]]; } const y = a.y ?? DESK, r = a.rect, H = GEAR[a.type].h * (a.k || 1), big = GEAR[a.type].decor ? Math.max(H, (r[1] - r[0]) / 2, (r[3] - r[2]) / 2) / 2.5 : 0, k = Math.max(1, a.k || 1, big), m = big > 1 ? H / 2 : 0.85 * k; // un grand décor se regarde de plus loin
    return [[a.x + 2.2 * k, y + 0.85 + 2.6 * k, a.z + 8.2 * k], [a.x, y + m, a.z]]; });
  const f = z.startsWith('desk:') && placed.furniture.find(f => f.id === z.slice(5)); if (f) return seen(f, f => [[f.x + 5, f.h + 9.5, f.w * 1.1 + 13], [f.x, f.h + 1.1, 0]]);
  const r = placed.racks.find(r => r.id === z); if (r) return seen(r, r => { const [w, h] = r.size, y = r.y + h / 2, d = Math.max(h * 1.9, w * 1.2) + 5; return faceOf(r, r.x, y, r.z, d); });
  if (z === 'board') { const v = [[placed.boardX + 4, placed.boardY + 3, 24], [placed.boardX, placed.boardY, -4]]; return placed.boardSide ? swing(v) : v; }
  if (z === 'squad') { const [p, t] = VIEWS.squad, e = placed.signY - 15.1, u = placed.signX - 14.4, v = [[p[0] + u, p[1] + e, p[2]], [t[0] + u, t[1] + e, t[2]]]; return placed.signSide ? swing(v) : v; }
  const m = z.startsWith('ams') && machines.find(m => m.id === z.split(':')[1]); if (!m) return VIEWS[z];
  const { x0, x1, h } = m.foot, d = Math.max(h * 1.9, (x1 - x0) * 1.7) + 4; return seen(placed.printers.find(p => p.id === m.id), g => faceOf(g, g.x + (x0 + x1) / 2, g.y + h * 0.5, g.z, d));
}
let wide = null; // { p, t, z } : vue d'avant le zoom, où ramène Échap ; gardée en passant d'un objet à l'autre, sauf si on s'est éloigné entre-temps ; back : déjà revenu
const pressView = z => document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === z || z.startsWith(b.dataset.view + ':')));
function flyZone(z) {
  const now = cam || { p: camera.position, t: controls.target }; if (z === 'all') wide = null; else if (!wide || now.p.distanceTo(now.t) > wide.p.distanceTo(wide.t) * 0.8) wide = { p: now.p.clone(), t: now.t.clone(), z: document.querySelector('[data-view][aria-pressed="true"]')?.dataset.view || '' }; else wide.back = false;
  const [p, t] = viewOf(z); flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t)); pressView(z);
}
function unzoom() { if (!wide || wide.back) return; const { p, t, z } = wide; wide.back = true; cam = { p0: camera.position.clone(), t0: controls.target.clone(), p, t, k: 0, ms: calm ? 1 : 1300 }; pressView(z); }
// Installé devant l'écran d'un portable : la souris et le clavier vont à la page affichée, jusqu'à un clic à côté
const HOME = `https://${lang.split('-')[0]}.wikipedia.org/`, LIMITS = ['minAzimuthAngle', 'maxAzimuthAngle', 'maxPolarAngle', 'minDistance'].map(k => [k, controls[k]]); let inside = null; // { id, p, t } : portable utilisé, et vue à retrouver
function enter(id) {
  const g = gear.get(id); if (!g || g.sees !== 'dash' || inside || photo) return false; if (selected) select(null); if (!$('#plan').hidden) showPlan(false); showTip(null); inside = { id, p: camera.position.clone(), t: controls.target.clone() }; bar(); $('#ecran').hidden = false;
  const c = g.screen.getWorldPosition(new THREE.Vector3()), n = new THREE.Vector3(0, 0, 1).transformDirection(g.screen.matrixWorld), k = 2 * Math.tan(camera.fov * Math.PI / 360), free = Math.max($('#ecran').getBoundingClientRect().top / innerHeight, 0.4), d = Math.max(g.view[1] * 1.1 / k / free, g.view[0] * 1.1 / k * innerHeight / (innerWidth - stockWidth()));
  c.addScaledVector(new THREE.Vector3(0, 1, 0).transformDirection(g.screen.matrixWorld), -k * d * (1 - free) / 2); // l'écran tient en entier au-dessus de la barre
  Object.assign(controls, { enabled: false, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, maxPolarAngle: Math.PI, minDistance: 0.5 }); cam = { p0: camera.position.clone(), t0: inside.t.clone(), p: c.clone().addScaledVector(n, d), t: c, k: 0, ms: calm ? 1 : 1100 };
  document.body.classList.add('inside'); openScreen(screenOf(id) ? id : null); screens(); return true;
}
function leave() { if (!inside) return; const { p, t } = inside; inside = null; openScreen(null); $('#ecran').hidden = true; document.body.classList.remove('inside'); controls.enabled = true; LIMITS.forEach(([k, v]) => { controls[k] = v; }); cam = { p0: camera.position.clone(), t0: controls.target.clone(), p, t, k: 0, ms: calm ? 1 : 1100 }; }
// ce que l'écran affiche : rien, un site ou un tableau de bord et sa vue ; dans la fiche du portable et dans la barre de l'écran
function sources(id) {
  const { o } = itemOf(layout, id), h = real && hass(), list = h ? dashboards(h) : [], eyes = cameras(h), [dash, view = ''] = (o.dash || '').split('/'), redraw = () => { drawPlan(); bar(); }, tabs = dash && !o.web ? views(h, dash, redraw) : [];
  const set = fn => { change(n => fn(itemOf(n, id).o), null, id); syncScreens(gear, real ? hass() : null); bar(); };
  if (dash && !list.some(([k]) => k === dash)) list.push([dash, dash]); // retiré de HA, ou réservé à un autre compte
  return [choice(tl('Écran'), [['fond:', tl('Fond d’écran')], ['', tl('Éteint')], ['web:', tl('Site ou vidéo YouTube')], ...(eyes.length || o.cams ? [['cams:', tl('Caméras')]] : []), ...list.map(([k, t]) => [k, tl`Tableau : ${t}`])], o.web ? 'web:' : o.cams ? 'cams:' : dash || (o.off ? '' : 'fond:'), v => { set(q => { delete q.web; delete q.dash; delete q.cams; delete q.off; if (v === 'web:') q.web = HOME; else if (v === 'cams:') q.cams = { ids: eyes.slice(0, MAX_CAMS).map(p => p.id), view: 'auto' }; else if (!v) q.off = true; else if (v !== 'fond:') q.dash = v; }); if (inside && v === 'web:') $('#ecran input').select(); }),
    ...(tabs.length > 1 ? [choice(tl('Vue'), tabs, view || tabs[0][0], v => set(q => { q.dash = `${dash}/${v}`; }))] : []), ...(o.cams ? [choice(tl('Disposition'), Object.entries(DISPLAYS), o.cams.view, v => set(q => { q.cams.view = v; })), pickCams(o.cams.ids, eyes, ids => set(q => { q.cams.ids = ids; }))] : [])];
}
function pickCams(ids, eyes, done) { // caméras cochées d'abord, dans l'ordre d'affichage
  const names = Object.fromEntries(eyes.map(p => [p.id, p.name])), rest = eyes.map(p => p.id).filter(id => !ids.includes(id)), full = ids.length >= MAX_CAMS, swap = (i, j) => { const n = [...ids]; [n[i], n[j]] = [n[j], n[i]]; done(n); };
  return el('div', { className: 'cams', role: 'group', ariaLabel: tl('Caméras') }, ...[...ids, ...rest].map((id, i) => {
    const on = i < ids.length, name = names[id] || tl('Non reliée'), move = (text, label, j) => el('button', { type: 'button', textContent: text, ariaLabel: label, title: label, disabled: j < 0 || j >= ids.length, onclick: () => swap(i, j) });
    return el('div', {}, el('label', { title: !on && full ? tl('Quatre caméras au plus par écran') : '' }, el('input', { type: 'checkbox', checked: on, disabled: !on && full, onchange: () => done(on ? ids.filter(k => k !== id) : [...ids, id]) }), name), ...(on && ids.length > 1 ? [move('‹', tl`Avancer ${name}`, i - 1), move('›', tl`Reculer ${name}`, i + 1)] : []));
  }));
}
function bar() { if (!inside) return; const o = itemOf(layout, inside.id)?.o; if (!o) return leave(); $('#e-src').replaceChildren(...sources(inside.id)); $('#ecran form').hidden = !o.web; $('#ecran input').value = o.web || ''; } // retiré : on s'en va
function browse(id, text) { const u = address(text.trim()); if (!u) { toast(tl('Cette adresse n’est pas valable')); return false; } if (itemOf(layout, id).o.web === u) reload(id); else { change(n => { itemOf(n, id).o.web = u; }, null, id); syncScreens(gear, real ? hass() : null); } return true; }
$('#ecran form').onsubmit = e => { e.preventDefault(); if (inside && browse(inside.id, $('#ecran input').value)) bar(); };
$('#e-out').onclick = leave; document.addEventListener('pointerdown', e => { if (inside && !e.target.closest('#ecran, iframe, .cameras')) leave(); }, true);
// Roue du bas : ouvre et ferme le menu des vues ; il se range dès qu'une vue est choisie ou qu'on touche autre chose
const openMenu = on => { if (!on && $('#menu').contains(document.activeElement)) $('#wheel').focus({ preventScroll: true }); $('#menu').inert = !on; $('#wheel').setAttribute('aria-expanded', on); if (on) $('#where [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' }); };
$('#wheel').onclick = () => openMenu($('#menu').inert);
document.addEventListener('pointerdown', e => { if (!$('#menu').inert && !e.target.closest('#views')) openMenu(false); }, true);
const visit = z => { if (selected) select(null); flyZone(z); showSquad(z === 'squad'); openMenu(false); };
$('#where').addEventListener('click', e => { const z = e.target.closest('[data-view]')?.dataset.view; if (z) visit(z); });
$('#night').onclick = () => setRoom({ light: night ? 'jour' : 'soir' });
$('#photo').onclick = () => setPhoto(!photo);

// ── Aménager ────────────────────────────────────────────────────────────────
const past = [], future = []; // aménagements précédents, pour annuler et rétablir
let gliding = false, pick3d = null; // objets en mouvement ; objet choisi dans « Aménager »
const away = o => !present(layout, o); // objet d'un autre univers
const itemOf = (l, id) => { if (id === 'board') { if (placed.boardX === undefined) return null; const o = l.board && !l.board.out ? l.board : { x: placed.boardX, y: placed.boardY, ...(placed.boardSide && { side: true }) }; if (l !== layout) l.board = o; return { kind: 'board', o }; } for (const [kind, list] of [['furniture', l.furniture], ['printer', l.printers], ['rack', l.racks], ['gear', l.gear]]) { const o = list.find(o => o.id === id); if (o) return { kind, o }; } const sign = l.sign || { x: placed.signX, y: placed.signY }; if (id === 'sign' && l !== layout) l.sign = sign; return id === 'sign' ? { kind: 'sign', o: sign } : null; };
const draft = () => bake(structuredClone(layout), placed); // copie de travail : chaque objet y a sa place actuelle
// Applique un aménagement s'il tient ; sinon l'ancien reste en place. first : l'objet qui garde sa place, les autres s'écartent.
// mode : 'sync' (relu depuis HA, la fiche ouverte reste), 'soft' (changement d'univers, rien n'est enregistré)
function arrange(next, focus, first, mode) {
  let p = plan(next, first); if (p.error) { toast(p.error); drawPlan(); return false; }
  if (selected && !mode) select(null); const piles = {}; for (const s of spools) { const sl = slotById.get(s.data.slot); if (sl?.pile) (piles[sl.pile] ??= { base: sl.base, own: sl.own, lean: sl.lean, list: [] }).list[sl.level] = s; }
  const from = new Map([...things].map(([id, t]) => [id, t.rest.clone()])), show = new Map(spools.map(s => [s, s.group.position.clone()]));
  if (mode !== 'soft') { bake(next, p); const q = plan(next); if (!q.error) p = q; if (!mode) { past.push(layout); if (past.length > 40) past.shift(); future.length = 0; } layout = next; save(layout, inHa); if (!mode) keep(); }
  placed = setLayout(layout, p); slotById.clear(); slots.forEach(s => slotById.set(s.id, s));
  { // les places des tables ont pu changer : chaque pile suit son meuble, puis rejoint la place la plus proche qui peut la contenir
    const free = new Map(); for (const sl of slots) if (sl.pile) { const f = free.get(sl.pile); if (f) f.n++; else free.set(sl.pile, { sl, n: 1 }); }
    for (const p of Object.values(piles).sort((a, b) => b.list.length - a.list.length)) { const list = p.list.filter(Boolean), to = p.base.clone(); if (things.has(p.own)) to.add(things.get(p.own).rest).sub(from.get(p.own)); let best = null, d = Infinity; for (const [id, f] of free) { const q = f.sl.base.distanceTo(to) + (list.length > 1 && !!f.sl.lean !== !!p.lean ? 6 : 0); if (f.n >= list.length && q < d) { d = q; best = id; } } list.forEach((s, i) => { s.data.slot = best ? `${best}:${i}` : ''; }); free.delete(best); }
  }
  const lost = spools.filter(s => !slotById.has(s.data.slot)), kept = spools.filter(s => slotById.has(s.data.slot)); taken.clear(); kept.forEach(s => taken.add(s.data.slot));
  if (real) { lost.forEach(remove); lost.length = 0; told = ''; } // la relecture de HA les remet à leur vraie place
  lost.forEach(s => { s.data.slot = spare().id; taken.add(s.data.slot); s.build(); });
  spools.forEach(s => { if (s === selected) return; const sl = slotById.get(s.data.slot), { p, q } = restPose(s), at = slide(sl, p.clone()); if (lost.includes(s) || (sl.pile && show.get(s).distanceTo(at) > 0.05)) travel(s, [p], q, 700); else { s.path = null; s.group.position.copy(at); s.group.quaternion.copy(q).premultiply(twist(sl)); } }); // les autres suivent l'objet qui les porte
  gliding = true; makeGhosts(); setLight(); drawNav(); drawPlan(); saveTables(); refresh(); readHa(); if (focus) flyZone(focus);
  if (lost.length) toast(lost.length > 1 ? tl`${lost.length} bobines sorties de l’imprimante et posées ailleurs` : tl`${lost.length} bobine sortie de l’imprimante et posée ailleurs`);
  return true;
}
const change = (fn, focus, first) => { const n = draft(); fn(n); return arrange(n, focus, first); };
function undo(a, b) { const l = a.pop(); if (!l) return; const now = layout, f = [...future], p = [...past]; if (!arrange(structuredClone(l))) return; past.splice(0, 99, ...p); future.splice(0, 99, ...f); b.push(now); drawPlan(); }
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const choice = (label, opts, value, fn) => { const s = el('select', { onchange: () => fn(s.value) }, ...opts.map(([v, n]) => new Option(n, v, false, v === value))); return el('label', {}, label, s); };
const field = (label, type, value, on) => el('label', {}, label, on(el('input', { type, value })));
const count = n => Array.from({ length: n }, (_, i) => [String(i + 1), String(i + 1)]);
const RANGEE = n => n > 1 ? tl`${n} rangées` : tl`${n} rangée`, COLONNE = n => n > 1 ? tl`${n} colonnes` : tl`${n} colonne`, BOITE = n => n > 1 ? tl`${n} boîtes` : tl`${n} boîte`;
const rackHint = o => o.depths > 1 ? tl`${RANGEE(o.levels)} × ${COLONNE(o.positions)} × ${o.depths} en profondeur, réglé dans TigerTag` : tl`${RANGEE(o.levels)} × ${COLONNE(o.positions)}, réglé dans TigerTag`, picture = k => el('img', { src: `assets/vignettes/${k}.webp`, alt: '', loading: 'lazy', draggable: false, onerror: e => { e.target.style.visibility = 'hidden'; } });

// Catalogue : tout ce qui peut entrer dans l'atelier
const TIGER = ['mascotte', 'scale', 'pod', 'podmini', 'spool', 'touch', 'nuancier'], LIGHT = ['led', 'lampe'], isText = k => !!GEAR[k]?.text, isDecor = k => !!GEAR[k]?.decor, isWindow = k => !!GEAR[k]?.window, isScreen = k => k === 'tv' || Object.hasOwn(PORTABLES, k), ofGear = keep => Object.entries(GEAR).filter(([k]) => !isDecor(k) && !isScreen(k) && !LIGHT.includes(k) && TIGER.includes(k) === keep).map(([k, t]) => ['gear', k, t.name]);
const CATALOG = [...Object.entries(BRANDS).map(([b, list]) => [`${tl('Imprimantes')} · ${b}`, Object.entries(list).map(([k, t]) => ['printer', k, t.name])]), [tl('Rangements'), Object.entries(TYPES).map(([k, t]) => ['rack', k, t.name])], [tl('Appareils TigerTag'), ofGear(true)], [tl('Meubles'), Object.entries(FURNITURE).map(([k, t]) => ['furniture', k, t.name])], [tl('Ordinateurs et télés'), Object.keys(GEAR).filter(isScreen).map(k => ['gear', k, GEAR[k].name])], [tl('Lumières'), LIGHT.map(k => ['gear', k, GEAR[k].name])], [tl('Objets'), ofGear(false)], [tl('Textes'), Object.entries(TEXTS).map(([k, t]) => ['gear', k, t.name])], [tl('Fenêtres'), Object.keys(GEAR).filter(isWindow).map(k => ['gear', k, GEAR[k].name])], [tl('Décor'), [...Object.keys(GEAR).filter(k => isDecor(k) && !isText(k) && !isWindow(k)).map(k => ['gear', k, GEAR[k].name]), ['board', 'board', tl('Panneau d’outils')]]]];
const LISTS = { furniture: 'furniture', printer: 'printers', rack: 'racks', gear: 'gear' }, LIMIT = { furniture: n => tl`Maximum atteint : ${n} meubles`, printer: n => tl`Maximum atteint : ${n} imprimantes`, rack: n => tl`Maximum atteint : ${n} rangements ajoutés`, gear: n => tl`Maximum atteint : ${n} appareils et objets` };
function add(kind, key) { // pose l'objet à la première place libre, sans rien pousser ; ajoute une table s'il n'y en a plus
  if (kind === 'board') { if (!hasBoard(site.world)) { toast(tl('Ce décor n’a pas de panneau d’outils : choisis « Bureau maker » ou « Garage avec établi ».')); return null; } if (placed.boardX === undefined && !change(n => { n.board = { x: 0, y: BOARD_Y }; })) return null; return 'board'; }
  const list = LISTS[kind], n0 = draft(), deco = kind === 'gear' && isDecor(key), max = MAX[deco ? 'decor' : list]; if (n0[list].filter(o => !o.tt && (kind !== 'gear' || isDecor(o.type) === deco)).length >= max) { toast(LIMIT[kind](max)); return null; }
  const id = newId(kind === 'rack' ? [...n0.racks, ...n0.furniture] : n0[list], { furniture: 'f', printer: 'm', rack: 'r', gear: 'g' }[kind]), desk = n0.furniture.map(f => f.id), t = kind === 'rack' ? TYPES[key] : GEAR[key]; let o, ons = [null];
  if (kind === 'furniture') o = { id, type: key };
  if (kind === 'printer') { o = { id, printer: key, ams: PRINTERS[key].solo ? [] : PRINTERS[key].ams.slice(0, 1), ext: !!PRINTERS[key].solo, mount: 'cote' }; ons = desk; }
  if (kind === 'rack') { const [levels, positions, depths] = t.def; let k = 1; while (n0.racks.some(r => r.name === tl`Rangement ${k}`)) k++; o = { id, name: tl`Rangement ${k}`, type: key, levels, positions, depths, mine: true }; ons = t.wall ? ['mur'] : t.table ? [...desk, 'sol'] : ['sol']; }
  if (kind === 'gear') { o = t.wall ? { id, type: key, x: 0, y: 21, w: key === 'tv' ? 55 * INCH : key === 'led' ? 10 : 6, ...(key === 'led' ? { led: newLed() } : {}) } : { id, type: key, x: 0, z: 1.2, turn: t.turn }; if (t.wall && deco) delete o.w; if (t.window) Object.assign(o, { x: -10, y: t.y, side: true }); if (t.text) o.txt = cleanText(); ons = t.wall ? ['mur'] : t.floor ? ['sol'] : t.free && deco ? ['sol', ...desk] : t.free ? [...desk, 'sol'] : desk; }
  const put = (n, on) => { n[list].push(on ? { ...o, on, ...(kind === 'gear' && on === 'sol' ? { z: 6 } : {}) } : { ...o }); const p = plan(n); return !p.error && (kind !== 'gear' || p.gear.some(g => g.id === id)) && arrange(n); };
  for (const on of ons) if (put(structuredClone(n0), on)) return id;
  if (['printer', 'gear'].includes(kind) && !t?.wall && !t?.free && n0.furniture.length < MAX.furniture) { const f = newId(n0.furniture, 'f'), n = structuredClone(n0); n.furniture.push({ id: f, type: 'table' }); if (put(n, f)) { toast(tl('Plus de place : une table a été ajoutée')); return id; } }
  toast(tl('Plus de place pour cet objet')); return null;
}
function drawTiles() {
  let open = [CATALOG[0][0]]; try { const o = JSON.parse(localStorage.getItem('catalogue')); if (Array.isArray(o)) open = o; } catch { /* illisible : première catégorie ouverte */ }
  const search = $('#a-search'), folds = CATALOG.map(([title, list]) => el('details', { open: open.includes(title) }, el('summary', { onclick: e => { if (search.value.trim()) return; open = open.filter(t => t !== title); if (!e.currentTarget.parentElement.open) open.push(title); localStorage.setItem('catalogue', JSON.stringify(open)); } }, el('h3', { textContent: title }), el('small', { textContent: list.length })), el('div', { className: 'tiles' }, ...list.map(([kind, key, name]) => {
    const b = el('button', { onclick: () => { const id = add(kind, key); if (id) showItem(id, true); } }, picture(`${kind}-${key}`), el('span', { textContent: name }));
    b.onpointerdown = e => { if (e.button || e.pointerType === 'touch') return; const go = m => { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 8) return; stop(); b.addEventListener('click', c => c.stopImmediatePropagation(), { capture: true, once: true }); const id = add(kind, key); if (id) { carry = { id, x: m.clientX, y: m.clientY, on: true, grip: [0, 0] }; controls.enabled = false; canvas.setPointerCapture(m.pointerId); document.body.classList.add('carry'); } }, stop = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', stop); }; addEventListener('pointermove', go); addEventListener('pointerup', stop); }; // glisser la vignette dans la pièce
    b.dataset.find = plain(`${title} ${name}`); return b;
  }))));
  $('#a-tiles').replaceChildren(...folds);
  search.oninput = () => { // ouvre les catégories trouvées ; champ vide : retour aux catégories ouvertes à la main
    const words = plain(search.value).split(/\s+/).filter(Boolean); let any = false;
    folds.forEach((d, i) => { const n = [...d.querySelectorAll('button')].filter(b => !(b.hidden = !words.every(w => b.dataset.find.includes(w)))).length; d.hidden = !n; d.open = words.length ? n > 0 : open.includes(CATALOG[i][0]); d.querySelector('small').textContent = n; any ||= n > 0; });
    $('#a-none').textContent = any ? '' : tl('Aucun objet ne correspond.');
  };
  search.onkeydown = e => { if (e.key === 'Escape' && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ''; search.oninput(); } }; // efface la recherche avant de fermer le panneau
}
// Noms affichés
const nameOf = id => { const r = itemOf(layout, id); if (!r) return ''; const { kind, o } = r; if (kind === 'furniture') return placed.furniture.find(f => f.id === id).name; if (kind === 'printer') return placed.printers.find(p => p.id === id).name; if (kind === 'rack') return o.name; if (kind === 'sign') return tl('Affiche TigerSquad'); if (kind === 'board') return tl('Panneau d’outils'); return titleOf(layout, o); };
const whereIs = on => tuckedIn({ on }) ? tl`Sous : ${nameOf(tuckedIn({ on }))}` : on === 'sol' ? tl('Par terre') : on === 'mur' ? tl('Au mur') : [...layout.racks, ...layout.gear].some(r => r.id === on) ? tl`Empilé sur ${nameOf(on)}` : nameOf(on);
const detail = ({ kind, o }) => kind === 'printer' ? o.ams.map(a => AMS_TYPES[a].name).join(' + ') || tl('Sans AMS') : kind === 'rack' ? TYPES[o.type].name : kind === 'gear' && !placed.gear.some(g => g.id === o.id) ? tl('Pas de place ici') : isText(o.type) ? o.txt.replace(/\n/g, ' ') : '';
const imageOf = ({ kind, o }) => kind === 'sign' ? 'sign' : kind === 'board' ? 'board-board' : `${kind}-${kind === 'printer' ? o.printer : o.type}`;
function drawItems() { // tout l'atelier, meuble par meuble
  const row = (id, head) => { const it = itemOf(layout, id), d = detail(it); return el('button', { className: head ? 'row head' : 'row', onclick: () => showItem(id, true) }, picture(imageOf(it)), el('span', {}, el('b', { textContent: nameOf(id) }), ...(d ? [el('small', { textContent: d })] : []))); };
  const on = (id, head) => { const list = [...layout.printers, ...layout.racks, ...layout.gear].filter(o => (o.on === id || tuckedIn(o) === id) && !away(o)), all = [...layout.printers, ...layout.racks, ...layout.gear]; for (const o of list) list.push(...all.filter(q => q.on === o.id)); return el('section', {}, head, ...list.map(o => row(o.id))); }; // avec ce qui est empilé dessus
  $('#o-list').replaceChildren(...layout.furniture.map(f => on(f.id, row(f.id, true))), on('sol', el('h3', { textContent: tl('Par terre') })), (() => { const s = on('mur', el('h3', { textContent: tl('Au mur') })); s.append(row('sign')); if (placed.boardX !== undefined) s.append(row('board')); return s; })());
}
// Réglage des sondes température / humidité d'un rack ou d'une imprimante (partagé avec la vue Racks 2D via save_ui_settings)
function probeForm(h, boxKey, subDefs = []) {
  const cur = envConfigOf(h, boxKey), temps = envEntities(h, 'temp'), hums = envEntities(h, 'hum');
  const opts = (list, val) => [['', tl('Aucune')], ...list.map(e => [e.id, `${e.name} (${e.state}${e.unit})`])];
  const sel = (label, list, val) => { const s = el('select', {}, ...opts(list, val).map(([v, n]) => new Option(n, v, false, v === val))); return [el('label', {}, label, s), s]; };
  const numIn = (label, val, min, max) => { const i = el('input', { type: 'number', value: String(val), min, max }); return [el('label', {}, label, i), i]; };
  const [gTL, gT] = sel(tl('Température'), temps, cur.temp || ''), [gHL, gH] = sel(tl('Humidité'), hums, cur.hum || '');
  const [twL, tw] = numIn(tl('Attention (°C)'), cur.tWarn ?? 30, -20, 119), [tcL, tc] = numIn(tl('Alerte (°C)'), Math.max((cur.tWarn ?? 30) + 1, cur.tCrit ?? 40), -19, 120);
  const [hwL, hw] = numIn(tl('Attention (%)'), cur.hWarn ?? 45, 0, 99), [hcL, hc] = numIn(tl('Alerte (%)'), Math.max((cur.hWarn ?? 45) + 1, cur.hCrit ?? 55), 1, 100);
  const fxSel = el('select', {}, ...[['pulse', tl('Respiration')], ['blink', tl('Clignotement')], ['subtle', tl('Halo fixe')]].map(([v, n]) => new Option(n, v, false, v === (cur.effect || 'pulse'))));
  const subCtrls = subDefs.map(({ key, label }) => {
    const sc = (cur.sub || {})[key] || {}, [tL, tS] = sel(tl('Température'), temps, sc.temp || ''), [hL, hS] = sel(tl('Humidité'), hums, sc.hum || '');
    return { key, tS, hS, nodes: [el('h4', { textContent: label }), el('div', { className: 'probe-grid' }, tL, hL)] };
  });
  const saveBtn = el('button', { type: 'button', textContent: tl('Enregistrer les sondes'), onclick: async () => {
    const tW = Number(tw.value || 30), tC = Math.max(tW + 1, Number(tc.value || 40)), hW = Number(hw.value || 45), hC = Math.max(hW + 1, Number(hc.value || 55));
    const sub = { ...(cur.sub || {}) };
    for (const c of subCtrls) { if (c.tS.value || c.hS.value) sub[c.key] = { temp: c.tS.value, hum: c.hS.value }; else delete sub[c.key]; }
    saveBtn.disabled = true;
    try { await saveEnvConfig(h, boxKey, { temp: gT.value, hum: gH.value, tWarn: tW, tCrit: tC, hWarn: hW, hCrit: hC, effect: fxSel.value, sub }); sensed = ''; sense(hass(), lastFound); toast(tl('Sondes enregistrées')); }
    catch (err) { toast(tl`Enregistrement refusé : ${err?.message || tl('erreur de Home Assistant')}`); }
    saveBtn.disabled = false;
  } });
  return el('details', { className: 'probe-cfg' }, el('summary', { textContent: tl('Sondes température / humidité') }),
    el('div', { className: 'probe-body' }, el('div', { className: 'probe-grid' }, gTL, gHL), el('div', { className: 'probe-grid' }, twL, tcL), el('div', { className: 'probe-grid' }, hwL, hcL), el('label', {}, tl('Effet d’alerte'), fxSel), ...subCtrls.flatMap(c => c.nodes), saveBtn));
}
// Fiche d'un objet
let typing = false; // un texte s'enregistre quand on quitte son champ, souvent en cliquant ailleurs dans le panneau : le redessiner à cet instant ferait perdre le clic
function drawItem() {
  if (typing) return;
  const id = pick3d, it = id && itemOf(layout, id); $('#p-item').hidden = !it; if (!it) return; const { kind, o } = it, set = fn => change(n => fn(itemOf(n, id).o, n), null, id), form = [], T = k => [k, AMS_TYPES[k].name], desks = layout.furniture.map(f => [f.id, nameOf(f.id)]);
  if (kind === 'printer') {
    const P = PRINTERS[o.printer], more = second(o), unit = P.build ? tl('Module') : 'AMS', unhang = o => { if (hung(o)) o.ext = false; };
    form.push(choice(tl('Modèle'), Object.entries(BRANDS).flatMap(([b, list]) => Object.entries(list).map(([k, t]) => [k, `${b} ${t.name}`])), o.printer, v => set(o => { o.printer = v; if (!PRINTERS[v].pad) delete o.pad; const ok = PRINTERS[v].ams, had = o.ams.length; o.ams = o.ams.filter(a => ok.includes(a)); if (had && !o.ams.length) o.ams = ok.slice(0, 1); unhang(o); })), choice(tl('Posée sur'), [...desks, ...layout.racks.filter(r => holds(r.type) && !tuckedIn(r) && !layout.racks.some(q => q.on === r.id)).map(r => [r.id, r.name])], o.on, v => set((o, n) => settleOn(n, id, v))),
      ...(P.ams.length ? [choice(`${unit} 1`, [['', tl('Aucun')], ...P.ams.map(T)], o.ams[0] || '', v => set(o => { if (v) o.ams[0] = v; else o.ams.shift(); if (!second(o).length) o.ams.splice(1); unhang(o); }))] : []));
    if (more.length) form.push(choice(`${unit} 2`, [['', tl('Aucun')], ...more.map(T)], o.ams[1] || '', v => set((o, n) => { o.ams = v ? [o.ams[0], v] : [o.ams[0]]; if (v && plan(n, id).error) o.mount = 'etagere'; })));
    if (canShelf(o)) form.push(choice(tl('Pose'), [['cote', o.ams[1] ? tl('Côte à côte') : P.open ? tl('À côté') : tl('Sur l’imprimante')], ['etagere', tl('Sur une étagère')]], o.mount, v => set(o => { o.mount = v; })));
    form.push(...(hung(o) ? [] : [choice(tl('Externe'), [['', tl('Aucune')], ['1', P.open ? tl('Au-dessus') : tl('À droite')]], o.ext ? '1' : '', v => set(o => { o.ext = !!v; }))]), ...(P.pad ? [choice(tl('Écran'), [['', tl('Aucun')], ...Object.entries(PADS).map(([k, t]) => [k, t.name])], o.pad || '', v => set(o => { if (v) o.pad = v; else delete o.pad; }))] : []), choice(tl('État'), [['', tl('Automatique')], ['ok', tl('En service')], ['hs', tl('Hors service')]], o.state || '', v => set(o => { o.state = v; })), choice(tl('Pièce imprimée'), Object.entries(MODELS).map(([k, t]) => [k, t.name]), o.piece || 'vase', v => set(o => { o.piece = v; })));
    const h = real && hass();
    if (h) {
      const haList = readPrinters(h), stList = studioPrinters(h), links = [['', tl('Automatique')], ...haList.map(p => [`ha:${p.id}`, `HA · ${p.name}`]), ...stList.map(p => [`studio:${p.id}`, `Tiger Studio · ${p.name}`]), ['none', tl('Aucune')]];
      if (o.ha && !links.some(([k]) => k === o.ha)) links.push([o.ha, o.ha]);
      form.push(choice(tl('Reliée à'), links, o.ha || '', v => { told = ''; set(o => { if (v) o.ha = v; else delete o.ha; }); }));
      const idx = placed.printers.findIndex(p => p.id === id), m = machines.find(m => m.id === id), info = printerEnvInfo(h, lastFound?.[idx], m?.name || nameOf(id), m?.units.length || o.ams.length);
      form.push(probeForm(h, info.envKey, info.amsKeys.map(k => ({ key: k, label: k }))));
    }
    if (real) form.push(el('p', { className: 'hint', textContent: tl('Ce modèle s’affiche quand la vraie pièce en cours n’est pas disponible.') }));
  }
  if (kind === 'rack') {
    const wall = o.type === 'mural', t = TYPES[o.type], max = t.max, over = q => { while (q) { if (q.id === id) return true; q = below(layout, q); } return false; };
    const spots = wall ? [['mur', tl('Au mur, libre')], ...desks.map(([k, n]) => [k, tl`Au-dessus : ${n}`]), ['sol', tl('Au mur, à la suite')]] : [['sol', tl('Par terre')], ...desks, ...desks.map(([k, n]) => [`sous:${k}`, tl`Sous : ${n}`]), ...layout.racks.filter(q => !over(q) && !cannotStack(o, q) && !occupied(layout, q.id, id)).map(q => [q.id, tl`Empilé sur ${q.name}`])];
    if (!o.tt) { const name = el('input', { value: o.name, maxLength: 24, onchange: () => set(o => { o.name = name.value.trim() || o.name; }) }); form.push(el('label', {}, tl('Nom'), name)); }
    form.push(choice(tl('Modèle'), Object.entries(TYPES).filter(([k]) => (!o.tt || fits(k, o)) && (holds(k) || !layout.printers.some(p => p.on === id))).map(([k, v]) => [k, v.name]), o.type, v => set((o, n) => { const was = o.type; o.type = v; if (!o.tt) { ['levels', 'positions', 'depths'].forEach((k, i) => { o[k] = Math.min(o[k], TYPES[v].max[i]); }); const u = TYPES[v].per; if (u) o.positions = Math.max(1, Math.round(o.positions / u)) * u; } if (v === 'mural' && was !== v) rehome(o, 'mur'); else if (was === 'mural' && v !== was) rehome(o, 'sol'); if (!flatTop(v)) { n.racks.forEach(q => { if (q.on === id) rehome(q, 'sol'); }); n.gear.forEach(q => { if (q.on === id) Object.assign(q, { on: 'sol', x: 0, z: 6 }); }); } if (o.on !== 'sol' && plan(n, id).error) rehome(o, 'sol'); })), choice(tl('Place'), spots, o.on, v => set(o => rehome(o, v))));
    if (o.tt) {
      form.push(el('p', { className: 'hint', textContent: rackHint(o) }));
      const h = real && hass();
      if (h) form.push(probeForm(h, `rack_${o.id}`, o.levels > 1 ? Array.from({ length: o.levels }, (_, l) => ({ key: `lvl_${l}`, label: tl`Rangée ${levelName(o, l)}` })) : []));
    }
    else form.push(choice(tl('Rangées'), count(max[0]), String(o.levels), v => set(o => { o.levels = +v; })), choice(tl('Colonnes'), t.per ? count(max[1] / t.per).map(([k]) => [String(k * t.per), `${k * t.per} (${BOITE(+k)})`]) : count(max[1]), String(o.positions), v => set(o => { o.positions = +v; })), choice(tl('Profondeur'), count(max[2]), String(o.depths), v => set(o => { o.depths = +v; })));
  }
  if (kind === 'gear') {
    const t = GEAR[o.type], live = (key, scale) => i => Object.assign(i, { oninput: () => { const g = gear.get(id); if (!g) return; if (scale) g.group.scale.setScalar(+i.value); else g.group.rotation.y = i.value * Math.PI / 180; stale = true; }, onchange: () => set(q => { q[key] = +i.value; }) });
    if (!t.text && !placed.gear.some(g => g.id === id)) form.push(el('p', { className: 'hint', textContent: t.wall ? tl('Pas de place libre sur le mur : réduis sa taille.') : tl('Pas de place ici : libère ce meuble ou choisis-en un autre.') }));
    if (!t.wall) form.push(...(t.floor ? [] : [choice(tl('Posé sur'), t.free ? [...desks, ['sol', tl('Par terre')], ...layout.racks.filter(r => flatTop(r.type) && !tuckedIn(r) && !layout.racks.some(q => q.on === r.id)).map(r => [r.id, r.name]), ...layout.gear.filter(g => GEAR[g.type].top && !away(g) && !bears(layout, g, id)).map(g => [g.id, nameOf(g.id)])] : desks, o.on, v => set(o => { rehome(o, v); o.x = 0; o.z = v === 'sol' ? 6 : layout.gear.some(g => g.id === v) ? 0 : 1.2; }))]), field(tl('Rotation'), 'range', 0, i => live('turn')(Object.assign(i, { min: -180, max: 180, step: 5, value: o.turn || 0 }))));
    if (t.text) {
      const out = el('p', { className: 'hint' }), tell = txt => { const miss = missing({ ...o, txt }); out.textContent = miss ? tl`Signes absents des polices, non dessinés : ${miss}` : placed.gear.some(g => g.id === id) ? '' : tl('Pas de place libre sur le mur : réduis sa taille.'); out.hidden = !out.textContent; };
      const box = el('textarea', { value: o.txt, rows: 2, maxLength: 60, oninput: () => { const txt = cleanText(box.value); sketch({ ...o, txt }); tell(txt); frameItem(); }, onchange: () => { const txt = cleanText(box.value); typing = true; try { set(q => { q.txt = txt; }); } finally { typing = false; } tell(txt); } }); tell(o.txt);
      form.push(el('label', {}, tl('Texte'), box), out, choice(tl('Style'), Object.entries(TEXTS).map(([k, t]) => [k, t.name]), o.type, async v => { await loadFonts([fontOf({ ...o, type: v })]); set(q => { q.type = v; }); }));
      form.push(el('div', { className: 'fonts', role: 'group', ariaLabel: tl('Police') }, ...Object.entries(FONTS).map(([k, [name, w, d]]) => { const b = el('button', { title: name, ariaLabel: name, innerHTML: `<svg viewBox="-2 0 ${w + 4} 40" aria-hidden="true"><path d="${d}"/></svg>`, onclick: async () => { if (await loadFonts([k])) set(q => { q.font = k; }); else toast(tl('Cette police n’a pas pu être chargée')); } }); b.setAttribute('aria-pressed', k === fontOf(o)); return b; })));
    }
    if (t.grow) form.push(field(tl('Taille'), 'range', 1, i => live('k', true)(Object.assign(i, { min: t.grow[0], max: t.grow[1], step: 0.05, value: o.k || 1 }))));
    if (o.type === 'spool') form.push(choice(tl('Bobine'), [['', tl('À gauche')], ['droite', tl('À droite')]], o.hand || '', v => set(q => { q.hand = v; })), choice(tl('Suit'), [['', tl('La plus proche')], ...placed.printers.map(p => [p.id, p.name])], o.printer || '', v => set(q => { q.printer = v; })));
    if (o.type === 'touch') form.push(choice(tl('Écran'), [['', tl('Automatique')], ['cards', tl('Cartes')], ['list', tl('Liste')]], o.view || '', v => set(q => { q.view = v; })));
    if (isScreen(o.type)) {
      form.push(...sources(id));
      if (o.web) form.push(field(tl('Adresse'), 'text', o.web, i => Object.assign(i, { inputMode: 'url', onchange: () => browse(id, i.value) || (i.value = o.web) })));
      if (o.web || o.dash || o.cams) form.push(el('button', { textContent: tl('Utiliser l’écran'), onclick: () => enter(id) || toast(tl('L’écran n’est pas encore prêt')) }));
      form.push(el('p', { className: 'hint', textContent: o.web ? tl('Certains sites refusent de s’afficher dans une autre page : l’écran reste alors gris. Pour YouTube, colle le lien d’une vidéo.') : real && hass() ? tl('Allumés en même temps, au plus : deux pages et deux écrans de caméras.') : tl('Les tableaux de bord viennent de ton Home Assistant.') }));
    }
    if (o.type === 'tv') { // la taille se voit pendant le réglage ; elle est posée au relâchement
      const w0 = Math.max(...tvSize(o)), out = el('p', { className: 'hint' }), tell = w => { const [a, b] = tvSize({ ...o, w }); out.textContent = `${Math.round(w / INCH)}″ · ${Math.round(a * 10)} × ${Math.round(b * 10)} cm`; }; tell(w0);
      form.push(choice(tl('Format'), [['', tl('Paysage')], ['1', tl('Portrait')]], o.portrait ? '1' : '', v => set(q => { if (v) q.portrait = true; else delete q.portrait; })),
        field(tl('Taille'), 'range', 0, i => Object.assign(i, { min: TV[0], max: TV[1], step: 1, value: Math.round(w0 / INCH), oninput: () => { const g = gear.get(id); tell(i.value * INCH); if (!g) return; g.group.scale.setScalar(i.value * INCH / w0); stale = true; }, onchange: () => set(q => { q.w = +(i.value * INCH).toFixed(3); }) })), out);
    } else if (o.type === 'led') { // la longueur se voit pendant le réglage
      const w0 = +o.w || 10, out = el('p', { className: 'hint', textContent: `${Math.round(w0 * 10)} cm` });
      form.push(...ledForm(id, set), choice(tl('Sens'), [['', tl('Horizontal')], ['1', tl('Vertical')]], o.portrait ? '1' : '', v => set(q => { if (v) q.portrait = true; else delete q.portrait; })),
        field(tl('Longueur'), 'range', 0, i => Object.assign(i, { min: LED[0], max: LED[1], step: 0.5, value: w0, oninput: () => { const g = gear.get(id); out.textContent = `${Math.round(i.value * 10)} cm`; if (!g) return; g.group.scale.x = i.value / w0; stale = true; }, onchange: () => set(q => { q.w = +i.value; }) })), out, el('p', { className: 'hint', textContent: tl('Panneau « Aménager » fermé, un clic sur la lampe ou le bandeau l’allume ou l’éteint.') }));
    } else if (t.wall && !t.decor) form.push(choice(tl('Largeur'), [['4', '40 cm'], ['6', '60 cm'], ['9', '90 cm'], ['12', '120 cm']], String(o.w || 8), v => set(q => { q.w = +v; })));
    form.push(el('div', { className: 'hues' }, ...t.names.map((n, i) => { const k = i ? 'color2' : 'color'; return field(n, 'color', o[k] || t.c[i], e => Object.assign(e, { onchange: () => set(q => { q[k] = e.value; }) })); }), ...(o.color || o.color2 ? [el('button', { textContent: tl('D’origine'), onclick: () => set(q => { delete q.color; delete q.color2; }) })] : [])));
  }
  if (kind === 'furniture' && id !== 'principal') form.push(choice(tl('Modèle'), Object.entries(FURNITURE).map(([k, t]) => [k, t.name]), o.type, v => set(o => { o.type = v; })));
  if (kind === 'furniture' && o.type === 'basse') form.push(el('div', { className: 'hues' }, field(tl('Couleur'), 'color', o.color || FURNITURE.basse.c, e => Object.assign(e, { onchange: () => set(q => { q.color = e.value; }) }))));
  else if (kind === 'furniture') form.push(...ledForm(id, set)); else if (o.type !== 'led' && hasLamp(id)) form.push(choice(tl('Lumière'), [['1', tl('Allumée')], ['', tl('Éteinte')]], dark(id) ? '' : '1', v => turn([id], !!v)), ...(dark(id) ? [] : [el('label', {}, tl('Luminosité'), powerRange(id, nameOf(id)))]));
  if (kind === 'sign') form.push(el('button', { textContent: tl('Style, photo et niveau'), onclick: () => showSquad(true) }));
  if (id !== 'principal' && !isWindow(o.type) && (kind === 'furniture' || kind === 'sign' || kind === 'board' || o.on === 'mur' || (kind === 'rack' && o.on === 'sol' && o.type !== 'mural'))) form.push(choice(tl('Mur'), [['', tl('Mur du fond')], ['1', tl('Mur de gauche')]], o.side ? '1' : '', v => set(o => {
    if (v) o.side = true; else delete o.side; if (o.y === undefined) delete o.x; else o.x = v ? hasWindow() ? -0.5 : -14 : 0; // au sol : première place libre ; accroché : près du coin, ou au milieu du mur plein
  })));
  // déplacement précis, au clavier ou au doigt
  const fixed = id === 'principal' || (kind === 'gear' && !placed.gear.some(g => g.id === id)), flat = kind === 'sign' || kind === 'board' || o.on === 'mur' || (kind === 'rack' && o.type === 'mural'), along = kind === 'furniture' || isWindow(o.type) || (kind === 'rack' && o.on === 'sol' && !flat), piled = kind === 'rack' && !!below(layout, o);
  const push = (dx, dy) => change(n => { const o = itemOf(n, id).o, r = placed.racks.find(r => r.id === id), q = r?.loc || r; if (kind === 'rack' && flat && o.on !== 'mur') Object.assign(rehome(o, 'mur'), { x: q.x, y: q.y, ...(r.loc && { side: true }) }); o.x += dx; if (dy) { if (flat) o.y -= dy; else o.z += dy; } }, null, id), arrow = (t, n, x, y) => el('button', { className: 'icon', textContent: t, ariaLabel: tl`${n} de 5 cm`, onclick: () => push(x, y) });
  if (!fixed && !piled) form.push(el('div', { className: 'line', role: 'group', ariaLabel: tl('Déplacer') }, el('span', { textContent: tl('Déplacer') }), arrow('◀', tl('À gauche'), -0.5, 0), ...(along ? [] : [arrow('▲', flat ? tl('Plus haut') : tl('Vers le mur'), 0, -0.5), arrow('▼', flat ? tl('Plus bas') : tl('Vers l’avant'), 0, 0.5)]), arrow('▶', tl('À droite'), 0.5, 0)));
  if (!fixed && !held(it)) form.push(el('div', { className: 'line', role: 'group', ariaLabel: tl('Pivoter') }, el('span', { textContent: tl('Pivoter') }), ...[['↺', tl('Pivoter vers la gauche'), -1], ['↻', tl('Pivoter vers la droite'), 1]].map(([t, n, d]) => el('button', { className: 'icon', textContent: t, ariaLabel: n, onclick: () => spin(id, d) })), el('small', { textContent: tl('ou touches ← →') })));
  const out = () => { const mine = layout.printers.filter(p => p.on === id).length; if (mine && !confirm(mine > 1 ? tl`Retirer ${nameOf(id)} et ses imprimantes ? Les bobines seront reposées ailleurs.` : tl`Retirer ${nameOf(id)} et son imprimante ? Les bobines seront reposées ailleurs.`)) return; pick3d = null; change(n => { if (kind === 'board') n.board = { out: true }; else if (kind === 'printer') n[LISTS[kind]] = n[LISTS[kind]].filter(q => q.id !== id); else drop(n, id); const left = new Set([...n.furniture, ...n.printers, ...n.racks, ...n.gear].map(q => q.id).concat(LAMPS)); if (n.power) n.power = Object.fromEntries(Object.entries(n.power).filter(([k]) => left.has(k))); }); }; // un identifiant libéré est réutilisé : son intensité part avec l'objet
  const zone = kind === 'board' ? 'board' : kind === 'printer' ? `ams:${id}:0` : kind === 'gear' ? `gear:${id}` : kind === 'sign' ? 'squad' : kind === 'furniture' ? `desk:${id}` : id;
  $('#i-name').textContent = nameOf(id); $('#i-where').textContent = kind === 'furniture' || kind === 'sign' || kind === 'board' ? '' : whereIs(kind === 'rack' && tuckedIn(o) && !placed.racks.find(r => r.id === id).under ? 'sol' : o.on); $('#i-pic').replaceChildren(picture(imageOf(it))); $('#i-form').replaceChildren(...form);
  $('#i-see').onclick = () => flyZone(zone); $('#i-out').hidden = id === 'principal' || kind === 'sign' || !!o.tt; $('#i-out').onclick = out;
}
function ledForm(id, set) { // bandeau mural, ou sous un plateau
  const { kind, o } = itemOf(layout, id), desk = kind === 'furniture', led = desk ? ledOf(o) : o.led, on = !!led && !o.dark, edit = c => set(q => { q.led = { ...(led || { ...newLed(), color: '#ffb46b' }), ...c }; delete q.dark; }), live = c => { const q = leds.find(q => q.id === id); if (q) q.led = { ...q.led, ...c }; };
  return [choice(desk ? tl('LED dessous') : tl('Lumière'), [['1', tl('Allumée')], ['', tl('Éteinte')]], on ? '1' : '', v => { if (led) turn([id], !!v); else edit({}); }), ...(on ? [choice(tl('Effet'), Object.entries(FX), led.fx, fx => edit({ fx })),
    ...(led.fx === 'arc' ? [] : [field(tl('Couleur'), 'color', led.color, i => Object.assign(i, { oninput: () => live({ color: i.value }), onchange: () => edit({ color: i.value }) }))]),
    field(tl('Luminosité'), 'range', 0, i => Object.assign(i, { min: 10, max: 100, step: 5, value: Math.round(led.k * 100), oninput: () => live({ k: i.value / 100 }), onchange: () => edit({ k: i.value / 100 }) }))] : [])];
}
// onglet « Pièce » : toutes les lumières de l'atelier
function drawLamps() {
  const ids = lamps(), name = id => id === 'plafond' ? tl('Plafonnier (le soir)') : itemOf(layout, id).kind === 'furniture' ? tl`LED : ${nameOf(id)}` : nameOf(id);
  $('#l-list').replaceChildren(el('h3', { textContent: tl('Lumières') }), el('div', { className: 'line' }, el('button', { textContent: tl('Tout allumer'), onclick: () => turn(ids, true) }), el('button', { textContent: tl('Tout éteindre'), onclick: () => turn(ids, false) })),
    el('div', { className: 'lamps' }, ...ids.map(id => el('div', {}, el('label', {}, el('input', { type: 'checkbox', checked: !dark(id), onchange: e => turn([id], e.target.checked) }), name(id)), powerRange(id, name(id))))));
}
function powerRange(id, label) { // bandeaux LED : leur propre réglage ; le reste : multiplicateur de l'intensité d'origine
  const it = !LAMPS.includes(id) && itemOf(layout, id), led = it && (it.kind === 'furniture' ? ledOf(it.o) : it.o.led), max = led ? 100 : 200;
  return Object.assign(el('input', { type: 'range' }), { min: 10, max, step: 5, value: Math.round((led ? led.k : power(id)) * 100), ariaLabel: `${tl('Luminosité')} : ${label}`,
    oninput: e => { // visible pendant le réglage, enregistré au relâchement
      const k = e.target.value / 100, q = leds.find(q => q.id === id), was = layout.power; if (led) { if (q) q.led = { ...q.led, k }; return; }
      layout.power = { ...was, [id]: k }; setLight(); layout.power = was;
    }, onchange: e => change(n => { if (led) itemOf(n, id).o.led = { ...led, k: e.target.value / 100 }; else n.power = { ...n.power, [id]: e.target.value / 100 }; }) });
}
function drawPlan() {
  if ($('#plan').hidden) return; if (pick3d && (!itemOf(layout, pick3d) || away(itemOf(layout, pick3d).o))) pick3d = null; const keep = [...$('#plan').querySelectorAll('button, input, select')], i = keep.indexOf(document.activeElement), y = $('#p-all').scrollTop;
  $('#plan').classList.toggle('one', !!pick3d); drawItem(); drawItems(); drawLamps(); $('#p-undo').disabled = !past.length; $('#p-redo').disabled = !future.length; frameItem();
  $('#p-all').scrollTop = y; if (i >= 0 && !document.contains(keep[i])) $('#plan').querySelectorAll('button, input, select')[i]?.focus({ preventScroll: true });
}
function drawNav() {
  const seen = document.querySelector('#where [aria-pressed="true"]')?.dataset.view, b = (name, view, image) => { const e = el('button', { title: name }, picture(image), el('span', { textContent: name })); e.dataset.view = view; e.setAttribute('aria-pressed', view === seen); return e; };
  $('#machines').replaceChildren(...machines.map(m => b(m.name, `ams:${m.id}`, imageOf(itemOf(layout, m.id))))); $('#stores').replaceChildren(...layout.racks.map(r => b(r.name, r.id, imageOf({ kind: 'rack', o: r }))));
}
const tab = k => { if (pick3d) { pick3d = null; drawPlan(); } document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k)); document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== k; }); $('#p-all').scrollTop = 0; };
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => tab(b.dataset.tab); });
function showItem(id, fly) { pick3d = id; showPlan(true); drawPlan(); $('#p-all').scrollTop = 0; if (fly && id) { $('#i-see').click(); } }
// contour de l'objet choisi
const mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry()), new THREE.LineBasicMaterial({ color: 0xff8a3c, toneMapped: false })); mark.visible = false; scene.add(mark);
function frameItem() { const t = things.get(pick3d); mark.visible = !!t && !photo && !$('#plan').hidden; stale = true; if (!mark.visible) return; t.group.updateMatrixWorld(true); const b = new THREE.Box3(); t.group.children.forEach(o => { if (!o.userData.loose) b.expandByObject(o); }); const c = b.getCenter(new THREE.Vector3()); b.getSize(mark.scale).addScalar(0.12); mark.userData.off = c.sub(t.group.position); mark.position.copy(t.group.position).add(mark.userData.off); }
// Pièce : murs, plateaux, lumière, qualité
function drawRoom() {
  const wall = field(tl('Murs'), 'color', roomPrefs.wall || '#74827e', e => Object.assign(e, { onchange: () => setRoom({ wall: e.value }) })), list = o => Object.entries(o).map(([k, v]) => [k, v.name || v]);
  $('#s-list').replaceChildren(wall, ...(roomPrefs.wall ? [el('button', { textContent: tl('Murs d’origine'), onclick: () => setRoom({ wall: '' }) })] : []), choice(tl('Plateaux'), list(TOPS), roomPrefs.top, top => setRoom({ top })), choice(tl('Lumière'), list(LIGHTS), roomPrefs.light, light => setRoom({ light })), field(tl('Luminosité générale'), 'range', 0, i => Object.assign(i, { min: 40, max: 160, step: 5, value: Math.round(roomPrefs.bright * 100), onchange: () => setRoom({ bright: i.value / 100 }) })), choice(tl('Qualité'), list(QUALITY), roomPrefs.quality, quality => setRoom({ quality })), choice(tl('Animations'), list(MOTION), roomPrefs.motion, motion => setRoom({ motion })), el('p', { className: 'hint', textContent: tl('Haute : plus net, demande une bonne carte graphique. Légère : pour un téléphone ou une tablette.') }));
}
$('#p-undo').onclick = () => undo(past, future); $('#p-redo').onclick = () => undo(future, past); $('#p-auto').onclick = () => { if (arrange(tidy(structuredClone(layout)), 'all')) toast(tl('Atelier rangé. « Annuler » remet comme avant.')); };
$('#i-back').onclick = () => tab('objects');
addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); if (k === 'y' || e.shiftKey) undo(future, past); else undo(past, future); } });
// Pivoter l'objet choisi : 15° par appui, un quart de tour pour un rangement ; les angles qui ne tiennent pas sont sautés
const held = ({ kind, o }) => kind === 'furniture' ? tl('Les meubles restent le long du mur') : kind === 'sign' || kind === 'board' || o.type === 'mural' || (kind === 'gear' && GEAR[o.type].wall) ? tl('Cet objet est accroché au mur') : kind === 'printer' && canShelf(o) && o.mount === 'etagere' ? tl('Son étagère est fixée au mur : mets d’abord l’AMS sur l’imprimante') : ''; // pourquoi l'objet ne tourne pas, ou rien
function spin(id, dir, again) {
  const it = itemOf(layout, id), no = it && held(it), step = it?.kind === 'rack' ? 90 : 15; if (!it) return; if (no) return toast(no);
  for (let k = 1; k * step < 360; k++) {
    const n = draft(), add = q => { q.turn = ((q.turn || 0) + dir * k * step + 540) % 360 - 180; if (it.kind === 'rack') n.racks.filter(r => r.on === q.id).forEach(add); }; add(itemOf(n, id).o); // une pile tourne ensemble
    const p = plan(n, id); if (p.error || placed.gear.some(g => !p.gear.some(q => q.id === g.id))) continue;
    if (arrange(n, null, id) && again) past.pop(); return; // touche maintenue : un seul pas à annuler
  }
  toast(tl('Pas la place de le tourner ici'));
}
addEventListener('keydown', e => { if (!/^Arrow(Left|Right)$/.test(e.key) || !pick3d || $('#plan').hidden || carry || $('#ask').open || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; e.preventDefault(); spin(pick3d, e.key === 'ArrowRight' ? 1 : -1, e.repeat); });
const showPlan = on => { if (on) { if (selected) select(null); $('#squad').hidden = true; } else pick3d = null; $('#plan').hidden = !on; $('#arrange').setAttribute('aria-pressed', on); drawPlan(); frameItem(); if (on) loadFonts(Object.values(TEXTS).map(t => t.font)); }; // polices de départ, pour un ajout immédiat
whenLate(() => { if (placed && fontsIn(layout).length) arrange(draft(), null, null, 'sync'); });
$('#arrange').onclick = () => { showPlan($('#plan').hidden); openMenu(false); }; $('#p-close').onclick = () => showPlan(false);
// Réglages gardés dans le compte HA : le plus récent l'emporte, d'un appareil à l'autre
let keepT = 0;
function keep() { const at = Date.now(); localStorage.setItem('maj', at); if (!real) return; clearTimeout(keepT); keepT = setTimeout(() => remember({ at, layout, room: roomPrefs, world: $('#world').value, tables: tables() }).catch(() => {}), 800); } // refusé par HA : le navigateur garde sa copie
async function resume() {
  const r = await recall().catch(() => null); if (!r || !(r.at > (+localStorage.getItem('maj') || 0)) || !r.layout || carry || past.length) return;
  const n = adopt(r.layout, stock(hass()).racks); if (!valid(n)) return; await loadFonts(fontsIn(n)); if (carry || past.length || !arrange(n, null, null, 'sync')) return; localStorage.setItem('maj', r.at);
  if (r.tables && typeof r.tables === 'object') { localStorage.setItem('tables-ha', JSON.stringify(r.tables)); spools.filter(s => s.data.slot.startsWith('table')).forEach(remove); told = ''; readHa(); } // les bobines posées sur les tables reprennent leur place
  if (WORLDS[r.world] && r.world !== $('#world').value) { $('#world').value = r.world; localStorage.setItem('univers', r.world); dress(); }
  const p = r.room || {}, ok = {}; if (p.wall === '' || /^#[0-9a-f]{6}$/i.test(p.wall)) ok.wall = p.wall; if (p.bright >= 0.4 && p.bright <= 1.6) ok.bright = p.bright; for (const [k, t] of [['top', TOPS], ['light', LIGHTS]]) if (Object.hasOwn(t, p[k])) ok[k] = p[k]; setRoom(ok, true); // la qualité dépend de l'appareil : elle ne se partage pas
}

// ── Souris : clic = fiche, glisser = déplacer. Panneau « Aménager » ouvert, tout se déplace ; fermé, les bobines et les appareils ──
const RIGHT = new THREE.Vector3(1, 0, 0), ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
let press = null, hover = null;
const aim = (x, y) => { ptr.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ptr, camera); }, onPlane = (n, d) => ray.ray.intersectPlane(plane.set(n, -d), hit), editing = () => !$('#plan').hidden;
const pick = e => { aim(e.clientX, e.clientY); return ray.intersectObjects(spools.map(s => s.proxy), false)[0]?.object.userData.spool || null; };
const thingAt = () => { // objet visé ; hors « Aménager », seulement les appareils (une imprimante devant les cache)
  const all = editing(), q = ray.intersectObjects([...things.values()].filter(t => t.kind !== 'decor' && (all || t.kind === 'gear' || t.kind === 'printer')).map(t => t.group), true)[0];
  if (!q) { const r = all && placed.racks.find(r => ray.ray.intersectsBox(new THREE.Box3(new THREE.Vector3(r.x - r.size[0] / 2, r.y, r.z - r.size[2] / 2), new THREE.Vector3(r.x + r.size[0] / 2, r.y + r.size[1], r.z + r.size[2] / 2)))); return r ? { id: r.id, kind: 'rack' } : null; } // une étagère se prend aussi par ses vides
  let o = q.object; while (o && !o.userData.thing) o = o.parent; const t = o && things.get(o.userData.thing); return t && (all || (t.kind === 'gear' && !isDecor(gear.get(t.id).o.type))) ? { id: t.id, kind: t.kind } : null;
};
const viewAt = () => { // vue de l'imprimante ou du rangement visé, s'il n'est pas caché ; un rangement compte aussi par ses vides
  const q = ray.intersectObjects([...things.values()].map(t => t.group), true)[0]; let o = q?.object; while (o && !o.userData.thing) o = o.parent; const t = o && things.get(o.userData.thing);
  if (t?.kind === 'printer') return `ams:${t.id}`; if (t?.kind === 'rack') return t.id;
  let best = null, d = q ? q.distance : Infinity; for (const r of placed.racks) { const [w, h, l] = r.size, p = ray.ray.intersectBox(new THREE.Box3(new THREE.Vector3(r.x - w / 2, r.y, r.z - l / 2), new THREE.Vector3(r.x + w / 2, r.y + h, r.z + l / 2)), new THREE.Vector3()), k = p && p.distanceTo(ray.ray.origin); if (p && k < d) { d = k; best = r.id; } } return best;
};
// ce qu'on saisit : { s } une bobine, { id } un objet. En aménagement, une bobine rangée fait bouger ce qui la porte
function grab(e) {
  const s = pick(e), sl = s && slotById.get(s.data.slot); if (s && !(editing() && !sl.pile && things.has(sl.own))) return { s };
  if (s) return { id: sl.own, kind: things.get(sl.own).kind }; return thingAt();
}
const board = g => { const p = g.screen.geometry.parameters, o = g.group.position, side = !!g.o.loc; if (!onPlane(side ? RIGHT : FRONT, (side ? o.x : o.z) + 0.145)) return null; return { u: (side ? o.z - hit.z : hit.x - o.x) / p.width + 0.5, v: (hit.y - o.y) / p.height + 0.5 }; };
let carry = null, paint = null; // objet tenu ; geste sur le nuancier
// Hors « Aménager », aucun objet ne se déplace (seules les bobines se déplacent). En aménagement, un tapis se choisit d'abord d'un clic.
const movable = id => editing() && (!GEAR[gear.get(id)?.o.type]?.flat || pick3d === id);
function paintStart(g) { const b = board(g); if (b && zone && onReset(b)) { zone = null; refresh(); return true; } const q = b && b.v > 0.12 && b.v < 0.82 && bandAt(b.u); if (!q) return false; const z = zone?.mode === q.mode ? zone : null, near = (a, b) => Math.abs(a - b) < 0.018; paint = { g, mode: q.mode, start: q.at, kind: z && near(q.at, z.a) ? 'l' : z && near(q.at, z.b) ? 'r' : z && q.at > z.a && q.at < z.b ? 'move' : 'new', a: z?.a, b: z?.b }; if (paint.kind === 'new') { zone = { mode: q.mode, a: Math.max(0, q.at - 0.06), b: Math.min(1, q.at + 0.06) }; refresh(); } return true; }
function paintMove() {
  const b = board(paint.g), q = b && bandAt(Math.max(paint.mode === 'hue' ? 0.03 : 0.77, Math.min(paint.mode === 'hue' ? 0.73 : 0.97, b.u))); if (!q) return; const p = q.at, s = paint.start;
  if (paint.kind === 'new') { const lo = Math.min(s, p), hi = Math.max(s, p); zone = hi - lo < 0.03 ? { mode: paint.mode, a: Math.max(0, p - 0.06), b: Math.min(1, p + 0.06) } : { mode: paint.mode, a: lo, b: hi }; }
  else if (paint.kind === 'l') zone = { ...zone, a: Math.min(p, zone.b - 0.04) }; else if (paint.kind === 'r') zone = { ...zone, b: Math.max(p, zone.a + 0.04) };
  else { const w = paint.b - paint.a, a = Math.max(0, Math.min(1 - w, paint.a + p - s)); zone = { ...zone, a, b: a + w }; } refresh();
}
// Mur visé pendant un déplacement : vrai pour le mur gauche. depth : profondeur d'un objet accroché
function aimsLeft(id, kind, o, depth) {
  if (isWindow(o.type)) return true;
  if (depth !== undefined) return onPlane(FRONT, depth) ? hit.x < depth - 10 && camera.position.x > depth - 10 : ray.ray.direction.x < 0;
  const floor = onPlane(UP, 0) && { x: hit.x, z: hit.z }; if (kind === 'furniture') return !!floor && floor.z > 3 && floor.x + 10 < floor.z;
  if (GEAR[o.type]?.floor) return false;
  let best = Infinity, left = null; const box = new THREE.Box3(), try3 = (q, x0, x1, y0, y1, z0, z1) => { if (q.loc) [x0, x1, z0, z1] = [z0 - 10, z1 - 10, -x1, -x0]; box.min.set(x0, y0, z0); box.max.set(x1, y1, z1); const p = ray.ray.intersectBox(box, new THREE.Vector3()), d = p && p.distanceTo(ray.ray.origin); if (p && d < best) { best = d; left = !!q.loc; } };
  for (const f of placed.furniture) { const x = (f.loc || f).x; try3(f, x - f.w / 2, x + f.w / 2, 0, f.h, -4, f.front); }
  for (const r of placed.racks) if (r.id !== id && r.type !== 'mural') { const q = r.loc || r, [w, h, d] = q.size; try3(r, q.x - w / 2, q.x + w / 2, r.y, r.y + h, q.z - d / 2, q.z + d / 2); }
  return left ?? (kind === 'rack' && !!floor && floor.x < -6.5 && floor.z > 4.2);
}
// L'objet suit la souris ; à chaque pas tout l'atelier est recalculé autour de lui, et rien n'est enregistré avant le lâcher
function carryMove(e) {
  const { id } = carry, t = things.get(id); if (!t) return; carry.base ??= draft();
  if (!carry.grip) { const p = screen(t.group.position); carry.grip = [p[0] - carry.x, p[1] - carry.y]; if (editing() && pick3d !== id) { pick3d = id; drawPlan(); } }
  aim(e.clientX + carry.grip[0], e.clientY + carry.grip[1]);
  const { kind, o } = itemOf(carry.base, id), flat = kind === 'sign' || kind === 'board' || (kind === 'gear' ? GEAR[o.type].wall : o.type === 'mural'), tries = [], depth = o.type === 'mural' ? -2.55 : -4, left = aimsLeft(id, kind, o, flat ? depth : undefined), onWall = q => { if (left) q.side = true; else delete q.side; return q; };
  const [desks, racks, items] = [placed.furniture, placed.racks, placed.gear].map(l => l.filter(q => !!q.loc === left).map(q => q.loc || q));
  if (left) { const { origin: a, direction: b } = ray.ray; a.set(-a.z, a.y, a.x + 10); b.set(-b.z, b.y, b.x); } // tout ce qui suit se calcule dans le repère du mur visé
  const tall = desks.filter(f => f.h === DESK), desk = () => { const f = desks.find(f => f.h < DESK && onPlane(UP, f.h) && Math.abs(hit.x - f.x) < f.w / 2 && hit.z > -4 && hit.z < f.front + 0.4); if (f) return { x: hit.x, z: hit.z, f }; let z = 9; if (onPlane(UP, DESK)) z = hit.z; if (z > 3.4 && z < 9) return { x: hit.x, z: 3.4, out: hit.z > 4.2 }; if (z === 9 || z < -3.6) { if (!onPlane(FRONT, -3.6)) return null; return { x: hit.x, z: -3.6 }; } return { x: hit.x, z, low: z >= 9 }; }; // au-delà du bord, l'objet reste au bord ; low : on vise sous le plateau ; f : la table basse visée
  const midOf = id => { const f = (carry.p || placed).furniture.find(f => f.id === id); return (f.loc || f).x; }, near = (x, list = desks) => list.reduce((a, f) => Math.abs(midOf(f.id) - x) - f.w / 2 < Math.abs(midOf(a.id) - x) - a.w / 2 ? f : a, list[0]);
  if (flat) { if (onPlane(FRONT, depth)) { const { x, y } = hit; tries.push(o => Object.assign(onWall(o), kind === 'sign' || kind === 'board' ? { x, y } : { on: 'mur', x, y })); } }
  else if (kind === 'furniture') { if (left ? onPlane(UP, 0) : onPlane(FRONT, 0)) { const { x } = hit; tries.push(o => { onWall(o).x = x; }); } }
  else {
    const d = desk();
    if (kind === 'rack') {
      const over = q => { while (q) { if (q.id === id) return true; q = below(carry.base, q); } return false; };
      for (const q of [...racks].sort((a, b) => b.y + b.size[1] - a.y - a.size[1])) { // au-dessus d'un autre rangement : empilé
        if (over(q) || cannotStack(o, q) || occupied(carry.base, q.id, id) || !onPlane(UP, q.y + q.size[1])) continue;
        if (Math.abs(hit.x - q.x) < q.size[0] / 2 && Math.abs(hit.z - q.z) < q.size[2] / 2) { tries.push(o => rehome(o, q.id)); break; }
      }
      if (d && !d.out) { const f = d.f || near(d.x, tall), mid = f && (d.f ? f.x : midOf(f.id)); if (f && Math.abs(mid - d.x) < f.w / 2) tries.push(o => Object.assign(rehome(o, f.id), { x: d.x - mid, z: d.z })); } // une table basse se vise là où elle était : l'objet tenu au ras du sol la pousse
      if (!d || d.out || d.low) { // on vise sous un plateau : le sol entre les pieds, ou le vide au-dessus si le regard est bas
        const floor = onPlane(UP, 0) ? { x: hit.x, z: hit.z } : null, at = floor && floor.z > -4.2 ? floor.z < 4.5 && floor : onPlane(FRONT, 0) && hit.y > 0 && hit.y < DESK - 0.4 && { x: hit.x }, f = at && near(at.x);
        if (f && Math.abs(midOf(f.id) - at.x) < f.w / 2) tries.push(o => Object.assign(rehome(o, `sous:${f.id}`), { ...at, x: at.x - midOf(f.id) }));
      }
      if (onPlane(FRONT, -2)) { let x = hit.x; if (onPlane(UP, 0) && hit.z > -4 && hit.z < 12) x = hit.x; tries.push(o => { onWall(rehome(o, 'sol')).x = x; }); }
    } else {
      const free = kind === 'gear' && GEAR[o.type].free, onDesk = d && !d.out && !d.low && (!!d.f || tall.some(f => Math.abs(midOf(f.id) - d.x) < f.w / 2));
      if (free && !GEAR[o.type].floor) for (const g of items.filter(g => GEAR[g.type].top && !bears(carry.base, g, id)).map(g => ({ ...g, up: (g.y ?? DESK) + GEAR[g.type].h * (g.k || 1) })).sort((a, b) => b.up - a.up)) if (!(onDesk && g.up < (d.f?.h ?? DESK)) && onPlane(UP, g.up) && hit.x > g.rect[0] && hit.x < g.rect[1] && hit.z > g.rect[2] && hit.z < g.rect[3]) { const { x, z } = hit; tries.push(o => Object.assign(o, { on: g.id, x: x - g.x, z: z - g.z })); break; } // sur un carton, sauf s'il est caché sous le plateau visé
      if (kind === 'printer' || (free && !GEAR[o.type].floor)) for (const q of [...racks].sort((a, b) => b.y + b.size[1] - a.y - a.size[1])) if ((kind === 'printer' ? holds : flatTop)(q.type) && !carry.base.racks.some(r => r.on === q.id) && onPlane(UP, q.y + q.size[1]) && Math.abs(hit.x - q.x) < q.size[0] / 2 && Math.abs(hit.z - q.z) < q.size[2] / 2) { const { x, z } = hit; const at = { x: x - q.x, z: z - q.z }; tries.push((o, n) => kind === 'printer' ? settleOn(n, id, q.id, at) : Object.assign(o, { on: q.id, ...at })); break; }
      if (free && (GEAR[o.type].floor || !onDesk) && onPlane(UP, 0)) { const x = left ? hit.z - 10 : hit.x, z = left ? -hit.x : hit.z; tries.push(o => Object.assign(o, { on: 'sol', x, z })); } // par terre : toujours dans le repère de la pièce
      if (d && !GEAR[o.type]?.floor && desks.length) { const f = d.f || near(d.x, tall.length ? tall : desks), mid = d.f ? f.x : midOf(f.id); tries.push(o => Object.assign(o, { on: f.id, x: d.x - mid, z: d.z })); }
    }
  }
  let error = ''; for (const set of tries) {
    const n = structuredClone(carry.base); set(itemOf(n, id).o, n); const p = plan(n, id); if (p.error) { error ||= p.error; continue; } if (placed.gear.some(g => !p.gear.some(q => q.id === g.id))) { error ||= tl('Pas assez de place ici'); continue; }
    carry.next = n; carry.p = p; error = ''; preview(p); if (left !== carry.left) { carry.left = left; frameItem(); } gliding = true; stale = true; break;
  }
  if (error) toast(error);
}
function dropCarry(ok) { const c = carry; carry = null; controls.enabled = true; canvas.style.cursor = ''; if (ok && c.next && arrange(c.next, null, c.id)) return; if (c.on) { preview(placed); gliding = true; } }
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x39c27a, transparent: true, opacity: 0.16, depthWrite: false });
const ghostHot = new THREE.MeshBasicMaterial({ color: 0x39c27a, transparent: true, opacity: 0.6, depthWrite: false });
const ghostGeo = new THREE.CylinderGeometry(0.96, 0.96, 0.56, 40).rotateZ(Math.PI / 2);
const phantomGeo = new THREE.LatheGeometry([[0.5, -0.31], [0.98, -0.31], [0.98, 0.31], [0.5, 0.31], [0.5, -0.31]].map(p => new THREE.Vector2(...p)), 48).rotateZ(Math.PI / 2);
let ghosts = [];
function makeGhosts() {
  ghosts.forEach(m => { scene.remove(m); glassMeshes.splice(glassMeshes.indexOf(m), 1); });
  ghosts = slots.filter(s => !s.locked).map(sl => { const m = new THREE.Mesh(ghostGeo, ghostMat); const { p, q } = restPose({ radius: 1, flanged: true }, sl); m.position.copy(p); m.quaternion.copy(q); m.visible = false; m.userData.slot = sl; scene.add(m); glassMeshes.push(m); return m; });
}
const showGhosts = on => ghosts.forEach(m => { m.userData.on = on && !at(m.userData.slot.id) && reachable(m.userData.slot); m.visible = m.userData.on; });
ao.render = (...a) => { const vis = glassMeshes.map(m => m.visible); glassMeshes.forEach(m => { m.visible = false; }); aoRender(...a); glassMeshes.forEach((m, i) => { m.visible = vis[i]; }); };

canvas.addEventListener('pointerdown', e => {
  if (e.button || photo) return; const g = grab(e); if (!g || g.id === 'principal') return; // l'établi principal reste au centre : on tourne autour
  if (g.s) press = { s: g.s, x: e.clientX, y: e.clientY }; else { const it = gear.get(g.id); if (editing() || it?.sees !== 'swatch' || !paintStart(it)) carry = { id: g.id, x: e.clientX, y: e.clientY, still: !movable(g.id) }; }
  if (carry?.still) return; controls.enabled = false; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (paint) { aim(e.clientX, e.clientY); return paintMove(); }
  if (carry?.still) { if (Math.hypot(e.clientX - carry.x, e.clientY - carry.y) > 6) carry = null; return; }
  if (carry) { if (carry.on || Math.hypot(e.clientX - carry.x, e.clientY - carry.y) > 6) { carry.on = true; canvas.style.cursor = 'grabbing'; showTip(null); carryMove(e); } return; }
  if (press && !dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) {
    if (real && noTag(press.s)) { toast(why(press.s, slotById.get(press.s.data.slot))); press = null; controls.enabled = true; return; }
    dragging = press.s; dragging.path = null; showGhosts(true); showTip(null);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), outPose(dragging).p);
  }
  if (dragging) {
    ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, camera);
    if (ray.ray.intersectPlane(plane, hit)) dragging.goal = hit.clone();
    target = null; let best = 70;
    for (const sl of slots) { if (sl.id === dragging.data.slot || !reachable(sl)) continue; const p = screen(restPose({ radius: 1, flanged: true }, sl).p), d = Math.hypot(p[0] - e.clientX, p[1] - e.clientY) + (at(sl.id) ? 12 : 0); if (d < best) { best = d; target = sl; } }
    ghosts.forEach(m => { m.material = m.userData.slot === target ? ghostHot : ghostMat; m.visible = m.userData.on || m.userData.slot === target; });
    if (target) { const o = at(target.id); toast(why(dragging, target) || (!o ? target.label : inRack(target) && inRack(slotById.get(dragging.data.slot)) ? tl`${target.label} : échange avec ${o.data.name}` : tl`${target.label} : occupé par ${o.data.name}`)); }
  } else if (!press && !e.buttons) { hover = photo ? null : pick(e); const ph = !hover && !photo && phantomAt(); showTip(e.buttons || e.pointerType === 'touch' ? null : hover || ph || null, !!ph, e); aim(e.clientX, e.clientY); const bad = !hover && !ph && !photo && e.pointerType !== 'touch' && signAt(); if (bad) showWhy(bad, e); const gr = !hover && !ph && !photo && e.pointerType !== 'touch' && thingAt(); canvas.style.cursor = gr && (gr.id === 'principal' || !movable(gr.id)) ? 'pointer' : hover || gr ? 'grab' : ph ? 'pointer' : !photo && !e.buttons && (signHit(ray) || !editing() && viewAt()) ? 'pointer' : ''; }
});
const lampAt = () => ray.intersectObjects([...[...things.values()].filter(t => t.kind !== 'decor' && t.kind !== 'board').map(t => t.group), decor()], true)[0]?.object.userData.lamp; // bandeau d'un établi ou PC, si rien ne le cache
let down = null; canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, true);
canvas.addEventListener('click', e => { if (photo || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || paint) return; const g = grab(e); if (g?.id === 'principal') return editing() && showItem('principal'); if (g) return; const ph = phantomAt(); if (ph) return select(ph); const no = blockAt(); if (no) return toast(real ? tl`${no.label} est bloqué. Il se débloque dans la vue Racks de la carte TigerTag.` : tl`${no.label} est bloqué.`); const k = !editing() && lampAt(); if (k) return turn([k], dark(k)); const z = !editing() && viewAt(); if (z) return visit(z); if (signHit(ray)) { showSquad(true); flyZone('squad'); } });
canvas.addEventListener('dblclick', () => { if (photo || inside || editing()) return; visit('all'); });
canvas.addEventListener('pointerleave', () => showTip(null));
const release = e => {
  controls.enabled = true; if (paint) { paint = null; return; }
  if (carry) { const { id, on } = carry; dropCarry(e.type === 'pointerup'); if (!on && e.type === 'pointerup') { if (editing()) showItem(id); else if (LIGHT.includes(gear.get(id)?.o.type)) turn([id], dark(id)); else if (gear.get(id)?.sees === 'dash') enter(id); else if (gear.get(id)?.sees !== 'swatch') visit(`gear:${id}`); } return; }
  if (!press) return;
  const s = press.s, d = dragging; press = dragging = null; showGhosts(false);
  if (!d) { if (e.type === 'pointerup') select(s === selected ? null : s); return; }
  d.goal = null; if (selected) { const o = selected; selected = null; $('#card').hidden = true; if (o !== d) home(o); }
  if (target && e.type === 'pointerup') move(d, target.id); target = null; home(d); renderList();
};
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
controls.addEventListener('start', () => { cam = null; });

// ── Rendu photo : lancer de rayons progressif ───────────────────────────────
const SAMPLES = 250;
let tracer = null, stale = true, busy = false;
function invalidatePhoto() { stale = true; }
async function setPhoto(on) {
  photo = on; stale = true; showTip(null); shade(); glimmer(); setAmbient(); hover = null; $('#photo').setAttribute('aria-pressed', on); if (!on) $('#photo').textContent = tl('Rendu photo');
  if (on && !tracer) {
    const { WebGLPathTracer } = await import('three-gpu-pathtracer');
    tracer = new WebGLPathTracer(renderer);
    Object.assign(tracer, { bounces: 5, filterGlossyFactor: 0.4, renderDelay: 0, minSamples: 1, fadeDuration: 300, rasterizeSceneCallback: () => composer.render() });
    tracer.tiles.set(4, 4); tracer.textureSize.set(1024, 1024);
    controls.addEventListener('change', () => { if (photo && !stale) tracer.updateCamera(); });
  }
}
canvas.addEventListener('webglcontextlost', () => { // carte graphique dépassée : la vue resterait vide, on repart (une fois par minute au plus)
  const last = +sessionStorage.getItem('coupure'); sessionStorage.setItem('coupure', Date.now()); sessionStorage.setItem('coupure-photo', photo ? 1 : ''); if (Date.now() - last > 60000) location.reload(); else toast(tl('La carte graphique est saturée. Ferme d’autres onglets, puis recharge la page.'));
});
function renderPhoto() {
  if (!tracer || busy) { composer.render(); return; }
  if (stale) {
    composer.render(); if (cam || spools.some(s => s.path) || moving) { $('#photo').textContent = tl('Attente…'); return; }
    busy = true; $('#photo').textContent = tl('Calcul…');
    setTimeout(() => { // laisse le navigateur afficher « Calcul… »
      try { tracer.setScene(scene, camera); stale = false; } catch (err) { console.error(err); setPhoto(false); toast(tl('Rendu photo indisponible sur cette machine')); }
      busy = false;
    }, 60); return;
  }
  if (tracer.samples < SAMPLES) { tracer.renderSample(); $('#photo').textContent = tracer.isCompiling ? tl('Préparation…') : tl`Photo ${Math.min(100, Math.floor(tracer.samples / SAMPLES * 100))} %`; }
}

// ── Boucle ──────────────────────────────────────────────────────────────────
const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const clock = new THREE.Clock(); let time = 0, moving = false, alive = false; // alive : la scène s'anime seule (impression, LED, alerte, caméra qui finit sa course)
function step(dt) {
  time += dt;
  if (cam) { cam.k = Math.min(1, cam.k + dt * 1000 / cam.ms); const k = ease(cam.k); camera.position.lerpVectors(cam.p0, cam.p, k); controls.target.lerpVectors(cam.t0, cam.t, k); if (cam.k === 1) cam = null; }
  alive = controls.update();
  moving = false; settle();
  if (gliding) { // l'aménagement glisse vers ses nouvelles places, bobines comprises
    gliding = glide(calm ? 9 : dt); moving = stale = true; const t = things.get(pick3d); if (t && mark.visible) mark.position.copy(t.group.position).add(mark.userData.off);
    for (const s of spools) if (!s.path && s !== dragging && s !== selected) { const sl = slotById.get(s.data.slot); const { p, q } = restPose(s, sl); s.group.position.copy(slide(sl, p)); s.group.quaternion.copy(q).premultiply(twist(sl)); } phantoms.forEach(m => m.position.copy(slide(m.userData.slot, m.userData.rest.clone()))); warns.forEach(m => m.position.copy(slide(m.userData.slot, warnSpot(m.userData.slot))));
  }
  for (const s of spools) {
    if (s === dragging && s.goal) { s.group.position.lerp(s.goal, 1 - Math.exp(-dt * 18)); s.group.quaternion.slerp(outPose(s).q, 1 - Math.exp(-dt * 10)); continue; }
    if (!s.path) continue;
    const p = s.path; p.t = Math.min(1, p.t + dt * 1000 / p.ms); const k = ease(p.t);
    s.group.position.copy(p.curve.getPoint(k)); s.group.quaternion.slerpQuaternions(p.q0, p.q, k); if (p.t === 1) s.path = null;
  }
  for (const [z, pv] of Object.entries(pivots)) { // couvercles et porte
    const open = dragging || (selected && zoneOf(selected) === z) || spools.some(s => s.path && zoneOf(s) === z);
    const cur = pv.obj.rotation[pv.axis], goal = open ? pv.open : 0, next = Math.abs(goal - cur) < 0.002 ? goal : cur + (goal - cur) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    if (next !== cur) { pv.obj.rotation[pv.axis] = next; moving = true; stale = true; }
  }
  for (const m of machines) { if (m.signal(dt, time)) moving = stale = true; alive ||= !!m.sign && !calm; }
  warns.forEach(m => { m.visible = !photo && m.userData.spool !== selected; m.scale.setScalar(calm ? 0.85 : 0.82 + 0.06 * Math.sin(time * 3.5)); }); if (warns.length && !calm && !photo) alive = true;
  if (pulse(time, photo)) alive = true; if (photo) return; glimmer(); alive ||= !calm && leds.some(q => q.on && q.led.fx !== 'fixe');
  // la première bobine présente alimente la pièce ; sortie de l'AMS pour être regardée, elle met l'impression en pause
  for (const m of machines) {
    const trays = m.slots.map(s => at(`ams:${m.id}:${s.unit}:${s.tray}`)), feed = real && m.real !== null ? m.slots.findIndex((s, i) => trays[i] && `${s.unit}:${s.tray}` === m.real) : trays.findIndex(Boolean); // dans HA, l'emplacement réellement utilisé
    trays.forEach((s, i) => m.load(i, s && !s.path && s !== selected && s !== dragging ? { color: s.data.color, r: radiusFor(s.data.weight), body: s.body } : null));
    if (m.active < 0 && m.loaded[feed]) m.start(feed);
    m.feed(feed); if (m.step(dt)) alive = true;
  }
}
// ménage la carte graphique : 60 images/s pendant une action ou quand la scène s'anime seule (à 30, une impression saccade sur un écran rapide), sinon rien n'est redessiné ; un simple survol ne change que la bulle
let last = 0, touched = 0, drawn = 0;
for (const e of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'input']) addEventListener(e, ev => { if (e !== 'pointermove' || ev.buttons) touched = performance.now(); }, { passive: true });
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(), busy = photo || cam || dragging || carry || moving || now - touched < 1500 || spools.some(s => s.path);
  if (now - last < (busy || alive ? 15 : 31)) return;
  last = now; step(Math.min(clock.getDelta(), 0.05));
  if (!busy && !alive && !stale && now - drawn < 1000) return; // une image par seconde quand même : rattrape ce qui change sans prévenir (image chargée, valeur d'une sonde)
  drawn = now; renderer.shadowMap.needsUpdate = true; if (photo) renderPhoto(); else { stale = false; composer.render(); } placeMe(); placeScreens(gear, camera, photo);
}

// ── État réel, relu dans HA toutes les 2 s : racks, bobines, TigerSquad, imprimantes ──
let told = '', told2 = '', toldSquad = '';
function remove(s) { if (selected === s) { selected = null; $('#card').hidden = true; } spools.splice(spools.indexOf(s), 1); scene.remove(s.group); s.body.traverse(o => { if (o.userData.own) o.geometry.dispose(); const k = glassMeshes.indexOf(o); if (k >= 0) glassMeshes.splice(k, 1); }); s.mat.dispose(); }
function readStock(h, found) {
  const st = stock(h); if (!st || carry) return; // rien ne bouge sous la main
  lowStock = st.lowStock;
  const rk = JSON.stringify(st.racks); if (rk !== told2) { told2 = rk; const n = adopt(layout, st.racks); if (JSON.stringify(n) !== JSON.stringify(layout)) { arrange(n, null, null, 'sync'); return; } } // arrange() relit HA aussitôt
  const sq = JSON.stringify(st.squad); if (st.squad && sq !== toldSquad) { toldSquad = sq; setSquad(st.squad).then(() => { $('#tier').value = SQUAD.tier; redraw(); }); }
  const list = st.spools.map(d => ({ ...d })), where = {}, seats = tables();
  for (const k of Object.keys(entityOf)) delete entityOf[k]; for (const k of Object.keys(studioOf)) delete studioOf[k]; // place dans l'imprimante -> bobine TigerTag
  placed.printers.forEach((p, i) => {
    const f = found?.[i]; if (!f) return;
    if (f.kind === 'ha') {
      for (const [k, t] of Object.entries(trays(h, f.id))) { const id = `ams:${p.id}:${k}`, s = list.find(d => d.ams === t.entity); if (s) s.slot = id; else if (t.tray && slotById.has(id)) list.push({ id, slot: id, ...t.tray }); if (slotById.has(id)) entityOf[id] = t.entity; where[t.entity] = `${p.name} · ${k === 'ext:0' ? tl('Bobine externe') : `AMS ${+k.split(':')[0] + 1} · T${+k.split(':')[1] + 1}`}`; }
    } else if (f.kind === 'studio') {
      for (const [k, t] of Object.entries(studioTrays(f))) { const id = `ams:${p.id}:${k}`; if (slotById.has(id)) studioOf[id] = t.studio; const s = t.uid && list.find(d => d.id.toUpperCase() === t.uid || d.twin === t.uid); if (s) { if (slotById.has(id)) s.slot = id; else s.where = t.label; } }
    }
  });
  const sig = JSON.stringify([list, lowStock, Object.keys(entityOf), Object.keys(studioOf)]); if (sig === told || dragging || photo || pending || $('#ask').open) return; told = sig;
  spools.filter(s => !list.some(d => d.id === s.data.id)).forEach(remove); taken.clear();
  for (const d of list) { const want = d.rack || d.slot; delete d.slot; if (want && slotById.has(want) && !taken.has(want)) { d.slot = want; taken.add(want); } else if (d.ams) d.where = where[d.ams] || tl('Dans une imprimante'); else if (d.loadedIn && !d.where) d.where = d.loadedIn; }
  const loose = list.filter(d => !d.slot), sit = (d, id) => { d.slot = id; taken.add(id); };
  for (const d of loose) { const f = [spools.find(s => s.data.id === d.id)?.data.slot, seats[d.id]].find(id => id?.startsWith('table') && slotById.has(id) && !taken.has(id)); if (f) sit(d, f); }
  for (const d of loose) if (!d.slot) { const f = spare(); if (f) sit(d, f.id); }
  hiddenSpools = [];
  for (const d of list) {
    if (!d.slot) { hiddenSpools.push(d); continue; } // tables pleines : signalé dans #hidden-note
    d.where ??= undefined; let s = spools.find(s => s.data.id === d.id);
    if (!s) { s = new Spool(d); scene.add(s.group); spools.push(s); const r = restPose(s); s.group.position.copy(r.p); s.group.quaternion.copy(r.q); s.path = null; continue; }
    const from = s.data.slot; s.update({ colors: undefined, unknown: undefined, from: undefined, fav: undefined, loadedIn: undefined, twin: undefined, ...d }); if (from !== d.slot && s !== selected) home(s); else if (!s.path && s !== selected) { const r = restPose(s); s.group.position.copy(r.p); s.group.quaternion.copy(r.q); }
  }
  refresh();
}
const UNLINKED = { status: 'Non reliée', pct: null, left: null }; // imprimante absente de Home Assistant : pas de fausse impression en cours
let sensed = '';
function sense(h, found = lastFound) { // sondes : celles de la carte dans HA (racks + imprimantes/AMS), sinon les valeurs de démonstration
  const mList = machines.map(m => { const i = placed.printers.findIndex(p => p.id === m.id); return { id: m.id, name: m.name, ...printerEnvInfo(h, found?.[i], m.name, m.units.length) }; });
  const envs = inHa ? h ? probes(h, layout.racks, mList) : {} : Object.fromEntries(layout.racks.filter(r => r.hum !== undefined).map(r => [r.id, { zones: [{ key: 'all', l: null, d: null, temp: r.temp, hum: r.hum, unit: '°C', level: 'ok', effect: 'pulse' }] }]));
  drawProbes(layout.racks, envs, machines);
  const badRacks = layout.racks.flatMap(r => (envs[r.id]?.zones || []).filter(z => z.level !== 'ok').map(z => [z.level, r.name + (z.l === null ? '' : ` · ${tl`rangée ${levelName(r, z.l)}`}`) + (z.d === null ? '' : ` · ${tl`profondeur ${z.d + 1}`}`), z.why]));
  const badPrinters = mList.flatMap(m => (envs[`printer:${m.id}`]?.zones || []).filter(z => z.level !== 'ok').map(z => [z.level, m.name + (z.mUnit === null ? '' : ` · ${z.key}`), z.why]));
  const bad = [...badRacks, ...badPrinters].sort((a, b) => (a[0] !== 'crit') - (b[0] !== 'crit')), wrong = spools.filter(isWrong), sig = JSON.stringify([bad, wrong.map(s => [s.data.id, s.data.name, placeOf(s), s.data.mismatch])]); if (sig === sensed) return; sensed = sig;
  $('#probes').replaceChildren(...bad.map(([level, name, why]) => el('li', { className: level }, el('b', { textContent: level === 'crit' ? tl`Alerte : ${name}` : tl`Attention : ${name}` }), el('span', { textContent: why }))),
    ...wrong.map(s => el('li', {}, el('button', { className: 'go', onclick: () => select(s) }, el('b', { textContent: `⚠ ${tl`Bobine incohérente : ${s.data.name}`}` }), el('span', { textContent: placeOf(s) })), ...wrongInfo(s.data.mismatch))));
}
function seek(h, m, l) { // vraie pièce en cours : le fichier arrive parfois après le début, on réessaie chaque minute
  if (l?.off || l?.kind !== 'ha') return; const job = l?.task && l.layers ? [l.id, l.task, l.layers].join('|') : ''; if (job !== m.job) { Object.assign(m, { job, tries: 0, next: 0 }); m.setReal(null); }
  if (!job || m.actual || m.seeking || m.tries > 9 || Date.now() < m.next) return; m.seeking = true; m.tries++; m.next = Date.now() + 60000;
  current(h, l.id, l.task, l.layers).then(p => { if (p && m.job === job) { m.setReal(p); stale = true; } }).catch(e => console.warn('Pièce en cours :', e)).finally(() => { m.seeking = false; });
}
function readHa() {
  if (photo) return; screens(); const h = hass(); if (inside && !itemOf(layout, inside.id)) leave();
  if (h && !real && stock(h)) { location.reload(); return; } // TigerTag vient de démarrer
  const found = h ? match(printerSpecs(), readPrinters(h), studioPrinters(h)) : null; lastFound = found || []; let changed = false;
  if (h && real) { const now = placed; readStock(h, found); if (placed !== now) return; }
  sense(h, found);
  machines.forEach(m => { const i = placed.printers.findIndex(p => p.id === m.id), f = found?.[i], t = h && f?.kind === 'ha' && trays(h, f.id), k = t && Object.keys(t).find(k => t[k].active); m.real = t ? k || '' : null; });
  placed.printers.forEach((p, i) => { const l = found?.[i] || (inHa ? UNLINKED : null), set = layout.printers.find(o => o.id === p.id).state, hs = set === 'hs' ? 'Hors service' : set === 'ok' || !l ? '' : l.off ? 'Hors ligne' : l.error ? 'Erreur' : ''; const m = machines.find(m => m.id === p.id); changed = m.status(l, hs) || changed; if (h && real) seek(h, m, l); });
  if (!changed) return;
  stale = true; if (!$('#tip').dataset.key) $('#tip').hidden = true; // l'incident survolé a pu changer
  $('#prints').replaceChildren(...machines.filter(m => m.live || m.hs).map(m => { const l = m.live, on = working(l) && !m.hs; return el('li', { className: m.taped ? 'hs' : m.mark }, el('b', { textContent: m.name }), el('span', { textContent: [tl(m.hs || l.status), l?.kind === 'studio' && l.name && l.name !== m.name && l.name, on && l.pct !== null && `${Math.round(l.pct)} %`, on && l.left !== null && tl`reste ${duration(l.left)}`, l && !l.off && l.nozzle && tl`buse ${l.nozzle}`, l && !l.off && l.bed && tl`plateau ${l.bed}`, l && !l.off && l.chamber && tl`chambre ${l.chamber}`, m.mark && (l.why || tl('Vérifier l’imprimante'))].filter(Boolean).join(' · ') })); }));
}
setInterval(readHa, 2000);
// Écoute des scans NFC (application compagnon ou TigerHome NFC) : ouvre la fiche et vole vers la bobine
const nfc = real && subscribeNfc(uid => {
  if (inside) leave(); if (!$('#menu').inert) openMenu(false);
  const s = spools.find(q => q.data.id.toUpperCase() === uid || q.data.twin === uid);
  if (s) { select(s, true); toast(tl`Scan NFC : ${s.data.name}`); return; }
  const hid = hiddenSpools.find(d => d.id.toUpperCase() === uid || d.twin === uid);
  toast(hid ? tl`Scan NFC : ${hid.name} non affichée (tables pleines)` : tl`Bobine ${uid} introuvable dans l’atelier`);
});

addEventListener('resize', resize);
setLook(roomPrefs); setMini(!!localStorage.getItem('stock-reduit')); applyMotion(); setQuality(); drawRoom(); setLight(); drawTiles(); makeGhosts(); drawNav(); refresh(); readHa(); if (real) resume();
{ const [p, t] = viewOf('all'); flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t)); cam.k = 0.999; }
// les programmes de la carte graphique se préparent en parallèle, sans bloquer la page ; la première image vient après
renderer.debug.checkShaderErrors = ['localhost', '127.0.0.1'].includes(location.hostname) && location.hash === '#debug'; renderer.setRenderTarget(composer.renderTarget1); const mats = [...renderer.compile(scene, camera)], limit = performance.now() + 4000; renderer.setRenderTarget(null);
const warm = new Promise(done => { const look = () => mats.every(m => renderer.properties.get(m).currentProgram?.isReady() ?? true) || performance.now() > limit ? done() : setTimeout(look, 10); look(); }); // compileAsync échoue si une matière est libérée pendant l'attente
if (sessionStorage.getItem('coupure-photo')) { sessionStorage.removeItem('coupure-photo'); setTimeout(() => toast(tl('Rendu photo trop lourd pour la carte graphique en ce moment.')), 1500); }
Promise.all([document.fonts.ready, warm]).then(() => { frame(); requestAnimationFrame(() => requestAnimationFrame(() => $('#loading').classList.add('done'))); return nfc; }).then(ok => { if (!real || ok || localStorage.getItem('nfc-refus')) return; localStorage.setItem('nfc-refus', '1'); toast(tl('Scan NFC : réservé aux administrateurs de Home Assistant')); }); // dit une seule fois
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.demo = { things, get past() { return past; }, showItem, showPlan, add, get carry() { return carry; }, set zone(z) { zone = z; refresh(); }, get real() { return real; }, get placed() { return placed; }, machines, gear, get zone() { return zone; }, setRoom, controls, arrange, get layout() { return layout; }, plan, spools, slots, move, select, home, at, renderer, camera, flyZone, setPhoto, get tracer() { return tracer; } };
