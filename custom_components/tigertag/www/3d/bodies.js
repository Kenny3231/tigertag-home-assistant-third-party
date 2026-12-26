// Corps de bobine du catalogue officiel TigerTag (mêmes identifiants que container_id dans l'intégration), dessinés d'après ses photos.
import * as THREE from 'three';
import * as T from './textures.js';

// identifiant, marque, libellé, type, tare en grammes. Source : TigerTag-Studio-Manager/data/container_spool/spools_filament.json
export const BODIES = [
  ['custom_no_masterspool', 'Generic', 'Refill', 'Without MasterSpool', 0],
  ['custom_cardboard', 'Generic', 'Cardboard', 'Customizable', 165],
  ['custom_plastic', 'Generic', 'Plastic', 'Customizable', 200],
  ['bambu_grey', 'Bambu Lab', 'Grey', 'Masterspool', 249],
  ['bambu_transp', 'Bambu Lab', 'Transparent', 'Masterspool', 256],
  ['r3d_grey', 'R3D', 'Grey', 'Masterspool', 278],
  ['sunlu_light_grey', 'Sunlu', 'Light Grey V2', 'Masterspool', 219],
  ['rosa3d_masterspool_white', 'Rosa3D', 'White', 'Masterspool', 250],
  ['esun_masterspool_black', 'eSun', 'Standard', 'plastic', 225],
  ['polymaker_cardboard', 'Polymaker', 'Standard', 'cardboard', 170],
  ['polymaker_panchroma_cardboard', 'Polymaker', 'Standard', 'cardboard', 145],
  ['panchroma_cardboard', 'Panchroma', 'Standard', 'cardboard', 145],
  ['aceaddity_carton', 'AceAddity', 'Standard', 'cardboard', 157],
  ['amazon_basic_black', 'Amazon', 'Basic Black', 'plastic', 234],
  ['amolen_clear', 'AMOLEN', 'Clear', 'plastic', 150],
  ['anycubic_black', 'Anycubic', 'Black', 'plastic', 129],
  ['anycubic_masterspool_black', 'Anycubic', 'Black', 'Masterspool', 218],
  ['arianeplast_black', 'ArianePlast', 'Black, Blue, Grey', 'plastic', 220],
  ['azurfilm_transparent', 'AzureFilm', 'Transparent', 'Masterspool', 217],
  ['azurfilm_black', 'AzureFilm', 'Black', 'plastic', 217],
  ['bambulab_ht', 'Bambu Lab', 'HT', 'Masterspool', 232],
  ['cc3d_black', 'CC3D', 'Black', 'plastic', 165],
  ['creality_black', 'Creality', 'Black', 'plastic', 204],
  ['creality_clear', 'Creality', 'Clear', 'plastic', 165],
  ['elegoo_carton', 'Elegoo', 'Standard', 'cardboard', 165],
  ['elegoo_masterspool_white', 'Elegoo', 'White', 'Masterspool', 232],
  ['eryone_black', 'Eryone', 'Black', 'plastic', 183],
  ['eryone_standard_carton', 'Eryone', 'Standard', 'cardboard', 154],
  ['deeplee_standard_carton', 'DEEPLEE', 'Standard', 'cardboard', 143],
  ['esun_epla_carton', 'eSun', 'Carton', 'cardboard', 168],
  ['esun_black', 'eSun', 'Black', 'plastic', 253],
  ['esun_clear', 'eSun', 'Clear', 'plastic', 205],
  ['esun_masterspool_2_0', 'eSun', 'eSpool+ 2.0', 'Masterspool', 210],
  ['extrudr_clear', 'Extrudr', 'Clear', 'plastic', 241],
  ['flashforge_black', 'Flashforge', 'Black', 'plastic', 171],
  ['forshape_black', 'Forshape', 'Black', 'plastic', 128],
  ['g3dpro_black', 'G3D Pro', 'Black', 'plastic', 232],
  ['giantarm_transparent', 'GIANTARM', 'Transparent', 'plastic', 180],
  ['geeetech_black', 'Geeetech', 'Black', 'plastic', 176],
  ['gst3d_anthracite', 'GST3D', 'Anthracite', 'plastic', 205],
  ['longer_black', 'Longer', 'Black', 'plastic', 180],
  ['overture_carton', 'Overture', 'Standard', 'cardboard', 170],
  ['printomax3d_carton', 'PrintoMax 3D', 'Standard', 'cardboard', 139],
  ['printomax3d_masterspool_grey', 'PrintoMax 3D', 'Grey', 'Masterspool', 230],
  ['sovb3d_red', 'SOVB 3D', 'Red', 'plastic', 149],
  ['sunlu_midnight_blue_v1', 'Sunlu', 'Midnight Blue V2', 'Masterspool', 165],
  ['sunlu_midnight_blue_v2', 'Sunlu', 'Midnight Blue V3', 'Masterspool', 219],
  ['sunlu_black', 'Sunlu', 'Black', 'plastic', 130],
  ['fiberlogy_grey', 'Fiberlogy', 'Light Grey', 'plastic', 292],
  ['prusa_carton_core', 'Prusament', 'Black', 'Masterspool', 205],
  ['3dxtech_plastic_black', '3DXTECH', 'Black', 'plastic', 258],
  ['formfutura_carton', 'Formfutura', 'Standard', 'cardboard', 165],
  ['wanhao_carton', 'Wanhao', 'Standard', 'cardboard', 142],
  ['inslogic_masterspool_black', 'Inslogic', 'Black', 'Masterspool', 232],
  ['jayo_plastic_black', 'Jayo', 'Black', 'plastic', 127],
  ['lotactree_masterspool_white', 'Lotactree', 'White', 'Masterspool', 150],
  ['lotactree_masterspool_transparent', 'Lotactree', 'Transparent', 'Masterspool', 194],
].map(([id, brand, label, type, tare]) => ({ id, brand, label, type, tare, refill: id === 'custom_no_masterspool', master: type === 'Masterspool' }));
const BY_ID = new Map(BODIES.map(b => [b.id, b]));
export const body = id => BY_ID.get(id) || BY_ID.get('custom_plastic');
// une recharge n'entre dans un AMS que montée : le masterspool de sa marque, sinon celui de Rosa3D
export const mountFor = brand => BODIES.find(b => b.master && b.brand.toLowerCase() === String(brand).toLowerCase()) || BY_ID.get('rosa3d_masterspool_white');

// ── Formes ──────────────────────────────────────────────────────────────────
// cut : grandes ouvertures (vraies découpes) ; holes : perforations fines ; art : impression sur la face visible ; core : couleur du noyau
const BLACK = '#17181a', KRAFT = '#c99a5f', PALE = '#d9dadb';
const spokes = (n = 6, a = 0.5, b = 0.87, fill = 0.74, ph = 0, skip = []) => ['sector', n, a, b, fill, ph, skip], slots = (n, a, b, w, ph = 0) => ['slot', n, a, b, w, ph];
const up = Math.PI / 2;
const SHAPES = {
  plein:     { color: BLACK, cut: [slots(3, 0.56, 0.8, 0.1, 0.35)] },
  plein_clair: { color: '#e8edf0', clear: 0.36, cut: [slots(3, 0.72, 0.84, 0.1, up)] },
  rayons:    { color: BLACK, cut: [spokes(6, 0.5, 0.87, 0.74, up / 3)], hub: 0.3 },
  rayons5:   { color: BLACK, cut: [['round', 5, 0.7, 0.185, up]], hub: 0.3 },
  dxtech:    { color: BLACK, cut: [spokes(10, 0.52, 0.9, 0.62, up, [0, 5])], art: g => { say(g, '3DXTECH', 0.7, 0.085, '#f2f2f2'); } },
  amazon:    { color: '#2e2f31', art: g => { say(g, 'amazonbasics', 0.57, 0.1, '#f4f4f4'); say(g, 'PLA', 0.78, 0.13, '#e98a2b'); box(g, 0.2, -0.92, 0.22, 0.26, '#f1f1ee'); } },
  azur_noir: { color: BLACK, holes: g => polar(g, 0.42, 0.93, 0.066, 0.023, plaque) },
  azur_clair: { color: '#eef1f2', clear: 0.42, core: 'kraft', holes: g => polar(g, 0.52, 0.8, 0.05, 0.012, (x, y) => y < 0.1 || x > 0.35) },
  bambu:     { color: '#c4c7c9', hub: 0.29, holes: g => grid(g, 0.42, 0.93, 0.043, 0.0095) },
  creality:  { color: '#242629', art: g => { const f = g.createRadialGradient(-0.75, 0.1, 0.05, -0.75, 0.1, 0.65); f.addColorStop(0, '#f1f7ff'); f.addColorStop(0.35, '#3f8fd0'); f.addColorStop(0.7, '#7a3a9c'); f.addColorStop(1, '#24262900'); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); disc(g, 0.38, '#242629'); say(g, 'CREALITY', 0.7, 0.13, '#fff'); codes(g, '#e8e8e8'); } },
  creality_clair: { color: '#e4e2f0', clear: 0.36, cut: [slots(3, 0.72, 0.86, 0.09, 0.9)] },
  deeplee:   { color: '#dda259', carton: true, cut: [spokes(5, 0.5, 0.88, 0.44, -up)], art: g => { say(g, 'DEEPLEE', 0.8, 0.11, '#fff'); say(g, 'PLA Filament', 0.68, 0.06, '#fff'); } },
  elegoo_carton: { color: '#dfab66', carton: true, cut: [slots(3, 0.52, 0.8, 0.1, up / 3)], art: g => { say(g, 'ELEGOO', 0.72, 0.13, '#2b2723'); codes(g, '#2b2723', 1); } },
  elegoo:    { color: '#e9eaea', core: 'kraft', cut: [slots(1, 0.5, 0.82, 0.09, Math.PI)], art: g => { ring(g, 0.9, 0.012, '#cfd1d2'); ring(g, 0.45, 0.012, '#cfd1d2'); say(g, 'ELEGOO', 0.78, 0.09, '#cdcfd0'); box(g, -0.25, 0.68, 0.5, 0.16, '#dcdede'); } },
  esun_noir: { color: BLACK, art: g => { disc(g, 0.86, '#17603d'); g.fillStyle = '#23875a'; g.beginPath(); g.ellipse(0.25, 0.28, 0.3, 0.62, 0.5, 0, 7); g.fill(); disc(g, 0.4, BLACK); say(g, 'eSUN', 0.63, 0.17, '#fff'); codes(g, '#fff'); } },
  esun_carton: { color: '#cf9a6c', carton: true, cut: [slots(1, 0.6, 0.76, 0.12)], art: g => { g.fillStyle = '#ddb08a'; g.beginPath(); g.ellipse(0.2, 0.3, 0.3, 0.6, 0.5, 0, 7); g.fill(); say(g, 'eSUN', 0.68, 0.15, '#2a211b'); codes(g, '#2a211b', 1); } },
  esun_2:    { color: BLACK, core: 'kraft', soft: true, holes: g => weave(g, 0.44, 0.9, 8), art: g => { box(g, -0.24, -0.93, 0.48, 0.22, BLACK); say(g, 'eSUN', 0.82, 0.13, '#5a5d60'); } },
  fiberlogy: { color: '#dfe1e2', cut: [slots(2, 0.5, 0.74, 0.12)], holes: g => dashes(g, 0.46, 0.93) },
  flashforge: { color: BLACK, cut: [spokes(6, 0.48, 0.88, 0.7)], art: g => box(g, -0.17, 0.55, 0.34, 0.24, '#0e0f10') },
  formfutura: { color: '#cb9860', carton: true, cut: [slots(1, 0.5, 0.74, 0.11)], art: g => { say(g, 'FORMFUTURA', -0.6, 0.15, '#c33a24'); say(g, '3D PRINTER FILAMENT', -0.75, 0.06, '#2a211b'); box(g, -0.2, -0.86, 0.4, 0.26, '#b98650'); } },
  inslogic:  { color: BLACK, core: 'kraft', holes: g => grid(g, 0.44, 0.93, 0.043, 0.011, (x, y) => Math.abs(y) < 0.13), art: g => { say(g, 'insl', 0.0, 0.2, '#8d9195', -0.66); say(g, 'gic', 0.0, 0.2, '#8d9195', 0.66); } },
  lotactree: { color: '#c2c5ca', core: 'kraft', holes: g => polar(g, 0.42, 0.93, 0.055, 0.011, (x, y) => y < 0.12), art: g => { fan(g, 0.4, 0.95, 0, '#0c4a1c', 1.65); say(g, 'LOTACTREE', 0.74, 0.08, '#fff'); say(g, '3D Printing Filament', 0.61, 0.075, '#fff'); box(g, -0.86, -0.34, 0.34, 0.28, '#f4f4f2'); } },
  oem_carton: { color: KRAFT, carton: true, cut: [spokes(4, 0.5, 0.85, 0.4, Math.PI / 4)] },
  overture:  { color: '#c39a57', carton: true, cut: [spokes(4, 0.52, 0.78, 0.36, Math.PI / 4)], art: g => { fan(g, 0.5, 0.94, 0, '#d8d9d8', 0.45); say(g, 'OVERTURE', 0.8, 0.08, '#4a4d50'); say(g, 'SUPER PLA+', 0.68, 0.08, '#2f3133'); codes(g, '#4b3a20'); } },
  panchroma: { color: '#b07340', carton: true, cut: [spokes(4, 0.5, 0.76, 0.34, Math.PI / 4)], art: g => { const f = g.createConicGradient(0, 0, 0); ['#ff8f5a', '#ffd24f', '#e9f06a', '#7fdcae', '#4fc3ea', '#9a7fe0', '#ff6f91', '#ff5d5d', '#ff8f5a'].forEach((c, i, a) => f.addColorStop(i / (a.length - 1), c)); disc(g, 1, f); say(g, 'Panchroma', 0.7, 0.11, '#fff'); say(g, 'www.panchroma3d.com', -0.86, 0.05, '#fff'); } },
  polymaker: { color: '#c98f45', carton: true, cut: [slots(1, 0.62, 0.84, 0.13, 2.25)], art: g => { say(g, 'PolyTerra™ PLA', 0.68, 0.11, '#e9c78f'); g.strokeStyle = '#e2b878'; g.lineWidth = 0.008; for (const r of [0.35, 0.43]) { g.beginPath(); g.ellipse(0.62, 0.35, r * 0.4, r, 0.5, 0, 7); g.stroke(); } codes(g, '#5b431f', 1); } },
  printomax: { color: '#cbc8c4', cut: [slots(3, 0.52, 0.84, 0.1, up)], holes: g => grid(g, 0.4, 0.93, 0.055, 0.013) },
  prusa:     { color: '#1b1d1f', core: 'kraft', soft: true, holes: g => hex(g, 0.36, 0.93, 0.078, 0.035, (x, y) => Math.abs(x * 0.55 + y * 0.83) < 0.09) },
  r3d:       { color: '#6d6f6f', soft: true, holes: g => hex(g, 0.4, 0.93, 0.088, 0.03, (x, y) => Math.abs(y) < 0.08 && x > 0) },
  rosa:      { color: '#f0f0ec', core: 'kraft', cut: [['voronoi']] },
  sunlu:     { color: '#d2d4d6', cut: [spokes(3, 0.5, 0.88, 0.32, up)], holes: g => polar(g, 0.42, 0.93, 0.055, 0.0125, plaque), art: g => { box(g, -0.19, 0.5, 0.38, 0.3, '#c6c8ca'); } },
  wanhao:    { color: '#c99350', carton: true, cut: [spokes(4, 0.5, 0.86, 0.38, Math.PI / 4)], art: g => { g.strokeStyle = '#ecd6b4'; g.lineWidth = 0.01; lattice(0.17, (x, y) => { const r = Math.hypot(x, y); if (r > 0.42 && r < 0.95) { poly(g, x, y, 0.09); g.stroke(); } }); box(g, -0.28, -0.7, 0.56, 0.16, '#c99350'); say(g, 'WANHAO', 0.62, 0.11, '#f6ead6'); box(g, -0.32, 0.65, 0.64, 0.14, '#c99350'); say(g, 'PREMIUM PRO', -0.72, 0.08, '#f6ead6'); } },
};
// identifiant -> [forme, retouches] ; absent : plastique ou carton générique
const LOOK = {
  bambu_grey: ['bambu'], bambu_transp: ['bambu', { color: '#dfe9ee', clear: 0.36 }], bambulab_ht: ['bambu', { color: '#36383a' }], r3d_grey: ['r3d'],
  sunlu_light_grey: ['sunlu'], sunlu_midnight_blue_v1: ['sunlu', { color: '#3b3d49', art: undefined }], sunlu_midnight_blue_v2: ['sunlu', { color: '#36435a', art: g => box(g, -0.19, 0.5, 0.38, 0.3, '#2f3b50') }], sunlu_black: ['flashforge'],
  rosa3d_masterspool_white: ['rosa'], esun_masterspool_black: ['esun_noir'], esun_black: ['esun_noir'], esun_epla_carton: ['esun_carton'], esun_masterspool_2_0: ['esun_2'],
  polymaker_cardboard: ['polymaker'], polymaker_panchroma_cardboard: ['panchroma'], panchroma_cardboard: ['panchroma'], amazon_basic_black: ['amazon'],
  anycubic_black: ['rayons'], anycubic_masterspool_black: ['rayons5', { core: 'kraft' }], azurfilm_transparent: ['azur_clair'], azurfilm_black: ['azur_noir'],
  creality_black: ['creality'], creality_clear: ['creality_clair'], elegoo_carton: ['elegoo_carton'], elegoo_masterspool_white: ['elegoo'], deeplee_standard_carton: ['deeplee'],
  flashforge_black: ['flashforge'], fiberlogy_grey: ['fiberlogy'], formfutura_carton: ['formfutura'], inslogic_masterspool_black: ['inslogic'], jayo_plastic_black: ['rayons', { hub: 0.36, color: '#2b2c2e' }],
  lotactree_masterspool_white: ['lotactree'], lotactree_masterspool_transparent: ['lotactree', { color: '#e9edf0', clear: 0.42 }], overture_carton: ['overture'], printomax3d_masterspool_grey: ['printomax'],
  prusa_carton_core: ['prusa'], '3dxtech_plastic_black': ['dxtech'], wanhao_carton: ['wanhao'],
  // sans photo propre dans le catalogue : forme générique, couleur du libellé
  amolen_clear: ['plein_clair'], esun_clear: ['plein_clair'], extrudr_clear: ['plein_clair'], giantarm_transparent: ['plein_clair'], gst3d_anthracite: ['plein', { color: '#3a3d40' }], sovb3d_red: ['plein', { color: '#a81a1f' }],
};

// ── Dessin des faces : repère -1..1, y vers le bas ──────────────────────────
const plaque = (x, y) => y > 0.46 && Math.abs(x) < 0.23;
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function polar(g, a, b, step, r, skip = () => false) { for (let q = a + step / 2; q < b; q += step) { const n = Math.round(2 * Math.PI * q / step), o = q * 7; for (let i = 0; i < n; i++) { const t = o + i / n * 2 * Math.PI, x = Math.cos(t) * q, y = Math.sin(t) * q; if (!skip(x, y)) dot(g, x, y, r); } } }
function grid(g, a, b, step, r, skip = () => false) { for (let x = -0.95; x < 0.95; x += step) for (let y = -0.95; y < 0.95; y += step) { const q = Math.hypot(x, y); if (q > a && q < b && !skip(x, y)) dot(g, x, y, r); } }
function lattice(step, fn) { const h = step * Math.sqrt(3) / 2; for (let j = -Math.ceil(1 / h); j * h < 1; j++) for (let x = -1 + (j & 1 ? step / 2 : 0); x < 1; x += step) fn(x, j * h); }
function poly(g, x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i + 0.5) * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
function hex(g, a, b, step, r, skip = () => false) { lattice(step, (x, y) => { const q = Math.hypot(x, y); if (q > a && q < b && !skip(x, y)) { poly(g, x, y, r); g.fill(); } }); }
function weave(g, a, b, n) { // losanges en spirale entre des rayons pleins
  const K = 56, N = 8, at = (i, j) => { const q = a * (b / a) ** (j / N), t = (i + (j % 2) / 2) / K * 2 * Math.PI; return [Math.cos(t) * q, Math.sin(t) * q]; };
  for (let j = 1; j < N; j++) for (let i = 0; i < K; i++) { if ((i + (j % 2) / 2) % (K / n) < 0.6) continue; const c = at(i, j), P = [at(i - (j % 2 ? 0 : 1), j - 1), [0, 0], at(i + (j % 2 ? 1 : 0), j - 1)], t = 2 * Math.PI / K * 0.41, q = Math.hypot(...c), w = Math.atan2(c[1], c[0]), up1 = q * (b / a) ** (0.82 / N), dn = q / (b / a) ** (0.82 / N); g.beginPath(); for (const [r, o] of [[up1, 0], [q, t], [dn, 0], [q, -t]]) g.lineTo(Math.cos(w + o) * r, Math.sin(w + o) * r); g.closePath(); g.fill(); }
}
function dashes(g, a, b) { g.lineWidth = 0.018; g.lineCap = 'round'; for (let q = a; q < b; q += 0.05) { const n = Math.round(q * 40); for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI + q * 9; if (Math.abs(Math.sin(t)) * q < 0.17) continue; g.beginPath(); g.arc(0, 0, q, t, t + 3.2 / n); g.stroke(); } } }
const disc = (g, r, c) => { g.fillStyle = c; dot(g, 0, 0, r); };
const ring = (g, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, 0.025); g.fill(); };
const fan = (g, a, b, t, c, half = 0.36) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, b, t - up - half, t - up + half); g.arc(0, 0, a, t - up + half, t - up - half, true); g.closePath(); g.fill(); };
const say = (g, str, y, size, c, x = 0) => { g.save(); g.scale(0.01, 0.01); g.fillStyle = c; g.font = `700 ${size * 100}px Bahnschrift, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x * 100, -y * 100); g.restore(); };
const codes = (g, c, n = 3) => { // petits pavés façon QR
  g.fillStyle = c; for (let k = 0; k < n; k++) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i * 7 + j * 13 + i * j + k) % 3) g.fillRect((k - (n - 1) / 2) * 0.17 - 0.06 + i * 0.0135, 0.62 + j * 0.0135, 0.0135, 0.0135);
};

function face(s, art) {
  const t = T.label(1024, 1024, (g, w) => {
    g.fillStyle = s.color; g.fillRect(0, 0, w, w); g.save(); g.translate(w / 2, w / 2); g.scale(w / 2, w / 2);
    if (s.carton) { g.globalAlpha = 0.07; for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#fff' : '#3a2410'; g.fillRect(T.rnd() * 2 - 1, T.rnd() * 2 - 1, 0.02 + T.rnd() * 0.05, 0.004); } g.globalAlpha = 1; }
    if (art) s.art?.(g);
    if (s.holes) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; s.holes(g); }
    g.restore();
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

// ── Flasque : parts = [géométrie, matière], face imprimée vers +x ──────────────────
const cache = new Map();
export function flange(id) {
  if (cache.has(id)) return cache.get(id);
  const b = body(id), [key, over] = LOOK[b.id] || [b.type === 'cardboard' || b.id === 'custom_cardboard' ? 'oem_carton' : 'plein'], s = { hub: 0.27, ...SHAPES[key], ...over };
  const sh = new THREE.Shape(); sh.absarc(0, 0, 0.992, 0, Math.PI * 2, false);
  const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); sh.holes.push(p); };
  hole(0, 0, s.hub);
  for (const [k, n, a, c, d, ph, skip = []] of s.cut || []) {
    if (k === 'voronoi') { voronoi(sh); continue; }
    for (let i = 0; i < n; i++) {
      if (skip.includes(i)) continue;
      const t = (k === 'round' ? d : ph) + i / n * Math.PI * 2, p = new THREE.Path();
      if (k === 'round') { hole(Math.cos(t) * a, Math.sin(t) * a, c); continue; }
      if (k === 'slot') { const w = d / 2, cs = Math.cos(t), sn = Math.sin(t); p.absarc(cs * (c - w), sn * (c - w), w, t - up, t + up, false); p.absarc(cs * (a + w), sn * (a + w), w, t + up, t + up * 3, false); p.closePath(); }
      else { // fenêtre en secteur, coins arrondis
        const h = Math.PI / n * d, e = Math.min(0.045, a * h * 0.45, (c - a) * 0.3), q = (r, u) => [Math.cos(t + u) * r, Math.sin(t + u) * r];
        p.moveTo(...q(c, -h + e / c)); p.absarc(0, 0, c, t - h + e / c, t + h - e / c, false); p.quadraticCurveTo(...q(c, h), ...q(c - e, h)); p.lineTo(...q(a + e, h)); p.quadraticCurveTo(...q(a, h), ...q(a, h - e / a)); p.absarc(0, 0, a, t + h - e / a, t - h + e / a, true); p.quadraticCurveTo(...q(a, -h), ...q(a + e, -h)); p.lineTo(...q(c - e, -h)); p.quadraticCurveTo(...q(c, -h), ...q(c, -h + e / c)); p.closePath();
      }
      sh.holes.push(p);
    }
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 80 });
  g.translate(0, 0, -0.011);
  const pos = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1) / 2, (pos.getY(i) + 1) / 2);
  g.rotateY(Math.PI / 2);
  const [caps, side] = g.groups, half = caps.count / 2;
  // une géométrie par matière : le lancer de rayons décale les matières d'un maillage qui en a plusieurs
  const part = (from, n) => { const o = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) o.setAttribute(k, new THREE.BufferAttribute(a.array.slice(from * a.itemSize, (from + n) * a.itemSize), a.itemSize)); return o; };
  const win = (s.cut || []).find(c => c[0] === 'sector' && !c[6]?.length), tagAt = win ? win[5] + Math.PI / win[1] : Math.PI / 2; // la puce se colle entre deux fenêtres
  const base = { roughness: s.carton ? 0.9 : s.clear ? 0.12 : 0.4, clearcoat: s.carton ? 0 : 0.18, clearcoatRoughness: 0.35, ...(s.clear ? { transparent: true, opacity: s.clear, depthWrite: false } : {}), ...(s.carton ? { normalMap: T.grainNormal } : {}) };
  const mat = art => new THREE.MeshPhysicalMaterial({ ...base, map: face(s, art), alphaTest: s.holes ? (s.soft ? 0.3 : 0.5) * (s.clear || 1) : 0 });
  const plain = new THREE.MeshPhysicalMaterial({ ...base, color: s.color, side: THREE.DoubleSide }), inner = mat(false), out = { parts: [...(s.art ? [[part(caps.start, half), inner], [part(caps.start + half, half), mat(true)]] : [[part(caps.start, caps.count), inner]]), [part(side.start, side.count), plain]], plain, hub: s.hub, tagAt, clear: !!s.clear, carton: !!s.carton, kraft: s.carton || s.core === 'kraft' };
  cache.set(id, out); return out;
}

function clip(poly, nx, ny, d) { // garde n·p <= d
  const out = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = p[0] * nx + p[1] * ny - d, b = q[0] * nx + q[1] * ny - d; if (a <= 0) out.push(p); if (a * b < 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
function voronoi(shape) { // ajours organiques des disques Rosa3D
  const pts = [], r0 = 0.40, r1 = 0.925, strut = 0.017;
  [[9, 0.50], [13, 0.66], [17, 0.83]].forEach(([n, r], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i + k * 0.4 + (T.rnd() - 0.5) * 0.55) / n * Math.PI * 2, rr = r + (T.rnd() - 0.5) * 0.07;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
  });
  const ghosts = pts.flatMap(([x, y]) => { const r = Math.hypot(x, y); return [r0, r1].map(b => { const k = (2 * b - r) / r; return [x * k, y * k]; }); });
  for (const p of pts) {
    let poly = [[p[0] - .5, p[1] - .5], [p[0] + .5, p[1] - .5], [p[0] + .5, p[1] + .5], [p[0] - .5, p[1] + .5]];
    for (const q of [...pts, ...ghosts]) {
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
      if (l < 1e-6 || l > 0.8) continue;
      poly = clip(poly, dx / l, dy / l, (p[0] * dx + p[1] * dy) / l + l / 2 - strut);
    }
    if (poly.length < 3) continue;
    const h = new THREE.Path(), mid = i => { const a = poly[i], b = poly[(i + 1) % poly.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    h.moveTo(...mid(poly.length - 1));
    poly.forEach((v, i) => h.quadraticCurveTo(v[0], v[1], ...mid(i)));
    shape.holes.push(new THREE.Path(h.getPoints(10))); // 10 segments par arrondi suffisent ; les 80 de l'extrusion donnaient 234 000 triangles par face
  }
}
