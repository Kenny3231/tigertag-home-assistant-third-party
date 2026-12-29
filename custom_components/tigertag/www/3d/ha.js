// Lecture de Home Assistant, et déplacement des bobines par les services de l'intégration TigerTag : imprimantes Bambu Lab (intégration bambu_lab), imprimantes Tiger Studio (toutes marques), racks, bobines, sondes, NFC et TigerSquad.
// La page doit être affichée dans HA (carte « Page web » ou panneau latéral) : elle lit les états déjà chargés par HA ; seul le fichier de l'impression en cours est demandé, avec la session de l'utilisateur (pieces.js).
import { tl, num } from './i18n.js';
// tl-dynamique: Impression | En pause | Préparation | Terminée | Échec | Prête | Hors ligne | Hors service | Erreur | Non reliée | Tiger Studio
const plain = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const BUSY = { running: 'Impression', pause: 'En pause', prepare: 'Préparation', init: 'Préparation', slicing: 'Préparation', finish: 'Terminée', failed: 'Échec', idle: 'Prête' };
const STUDIO_BRAND = { 'Bambu Lab': 'bambulab', Creality: 'creality', Elegoo: 'elegoo', Anycubic: 'anycubic', FlashForge: 'flashforge', Snapmaker: 'snapmaker', Prusa: 'prusa', FLSun: 'flsun' };

export function hass() { try { return window.parent !== window ? window.parent.document.querySelector('home-assistant')?.hass || null : null; } catch { return null; } } // page d'un autre site : accès refusé par le navigateur

// une entrée par imprimante Bambu Lab dans HA, dans l'ordre des noms : { kind: 'ha', id, model, name, status, off, error, alert, why, door, pct, left, nozzle, bed, chamber, layer, layers, task, mapping }
export function printers(h) {
  const by = {};
  for (const e of Object.values(h.entities || {})) if (e.platform === 'bambu_lab' && e.translation_key && e.device_id) (by[e.device_id] ??= {})[e.translation_key] = h.states[e.entity_id];
  return Object.entries(by).filter(([, k]) => k.print_status).map(([id, k]) => {
    const d = h.devices[id] || {}, on = s => s?.state === 'on', val = s => { const v = parseFloat(s?.state); return Number.isFinite(v) ? v : null; };
    const temp = (a, b) => val(a) === null ? null : `${Math.round(val(a))}${val(b) ? ` / ${Math.round(val(b))}` : ''} ${a.attributes.unit_of_measurement || '°C'}`;
    const st = k.print_status.state, off = ['offline', 'unavailable', 'unknown'].includes(st) || k.online?.state === 'off', u = k.remaining_time?.attributes.unit_of_measurement, t = val(k.remaining_time);
    const error = !off && on(k.print_error), hms = !off && on(k.hms_errors) ? k.hms_errors.attributes : {}, all = Object.keys(hms).filter(n => /^\d+-Error$/.test(n)), told = all.filter(n => hms[n.replace('Error', 'Severity')] !== 'info').map(n => hms[n]); // une simple information n'est pas un incident
    return { kind: 'ha', id, model: plain(d.model), name: d.name_by_user || d.name || '', off, running: st === 'running', error, alert: !off && on(k.hms_errors) && (!all.length || told.length > 0), why: [...new Set([error && k.print_error.attributes.error, ...told])].filter(Boolean).join(' · '), door: !off && on(k.door_open), status: off ? 'Hors ligne' : BUSY[st] || st,
      pct: val(k.print_progress), left: t === null ? null : Math.round(t * (u === 'h' ? 60 : u === 's' ? 1 / 60 : 1)), nozzle: temp(k.nozzle_temp, k.target_nozzle_temp), bed: temp(k.bed_temp, k.target_bed_temp), chamber: temp(k.chamber_temp), layer: val(k.current_layer), layers: val(k.total_layers), task: ['unknown', 'unavailable'].includes(k.subtask_name?.state) ? '' : k.subtask_name?.state || '', mapping: k.subtask_name?.attributes.ams_mapping || null };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
// imprimantes déclarées dans Tiger Studio (toutes marques) : [{ id, brand, doc_id, name, units }]
export const studioPrinters = h => h?.states['sensor.tigertag_statistiques']?.attributes.studio_printers || [];
// modèle et AMS de chaque imprimante, dans le même ordre que printers() et trays()
export const owned = h => printers(h).map(p => ({ model: p.model, ams: Object.values(h.devices).filter(d => d.via_device_id === p.id && /^ams/i.test(d.model || '')).sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true })).map(d => plain(d.model)) }));
// appairage manuel prioritaire (`ha:id`, `studio:brand/doc_id`, `none`), sinon automatique par modèle (HA) puis marque/nom (Tiger Studio)
const asStudio = sp => ({ kind: 'studio', ...sp, status: 'Tiger Studio', off: false, running: false, error: false, alert: false, why: '', door: false, pct: null, left: null, nozzle: null, bed: null, chamber: null, layer: null, layers: null, task: '', mapping: null });
// modèle de la marque nommé dans « name », le plus long d'abord (« K2 Plus » n'est pas une « K2 ») ; '' si aucun
const core = s => plain(s).replace(/(combo|emoji)$/, '');
function modelIn(name, models) {
  const words = String(name || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), runs = new Set(words.flatMap((_, i) => words.slice(i).map((_, n) => words.slice(i, i + n + 1).join(''))));
  return models.map(core).filter(m => runs.has(m)).sort((a, b) => b.length - a.length)[0] || '';
}
export function match(specs, haList, studioList = []) {
  const leftHa = [...(haList || [])], leftSt = [...(studioList || [])], out = specs.map(() => undefined);
  const take = (arr, fn) => { const i = arr.findIndex(fn); return i < 0 ? null : arr.splice(i, 1)[0]; };
  specs.forEach((s, i) => { // 1. choix explicites
    const link = typeof s === 'object' ? s.ha : ''; if (!link) return;
    if (link === 'none') { out[i] = null; return; }
    if (link.startsWith('ha:')) { out[i] = take(leftHa, p => p.id === link.slice(3)); return; }
    if (link.startsWith('studio:')) { const sp = take(leftSt, p => p.id === link.slice(7)); out[i] = sp ? asStudio(sp) : null; }
  });
  const alone = {}; // marque -> imprimantes de la pièce sans modèle retrouvé
  specs.forEach((s, i) => { // 2. appairage automatique, par modèle
    if (out[i] !== undefined) return;
    const model = plain(typeof s === 'object' ? s.model : s), brand = typeof s === 'object' ? STUDIO_BRAND[s.brand] || plain(s.brand) : 'bambulab', models = [model, ...(s.models || [])], same = p => modelIn(p.name, models) === core(model);
    if (brand === 'bambulab') {
      const ha = take(leftHa, p => p.model === model); if (ha) { out[i] = ha; return; }
      const sp = take(leftSt, p => p.brand === 'bambulab' && same(p));
      out[i] = sp ? asStudio(sp) : null; return;
    }
    const okBrand = p => p.brand === brand || (brand === 'flsun' && ['klipper', 'octoprint'].includes(p.brand));
    const sp = take(leftSt, p => okBrand(p) && same(p));
    if (sp) out[i] = asStudio(sp); else { out[i] = null; (alone[brand] ??= []).push([i, models]); }
  });
  for (const [brand, list] of Object.entries(alone)) { // 3. nom libre (« Atelier ») : seulement s'il n'y a aucun doute, sinon « Reliée à »
    const free = leftSt.filter(p => p.brand === brand && !modelIn(p.name, list[0][1]));
    if (list.length === 1 && free.length === 1) out[list[0][0]] = asStudio(free[0]);
  }
  return out;
}
export const duration = m => m === null ? '' : m < 60 ? tl`${m} min` : tl`${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
export const working = l => !!l && !l.off && ['Impression', 'En pause', 'Préparation'].includes(l.status);

const hex = c => /^#[0-9a-f]{6}/i.test(c || '') ? c.slice(0, 7) : null, range = (a, b) => a || b ? `${a || '?'}–${b || '?'}` : '—';
// emplacements d'une imprimante Bambu Lab HA : 'unité:place' ou 'ext:0' -> { entity, active, tray }
export function trays(h, device) {
  const list = Object.values(h.entities).filter(e => e.platform === 'bambu_lab' && ['tray', 'external_spool'].includes(e.translation_key) && h.devices[e.device_id]?.via_device_id === device && h.states[e.entity_id]);
  const units = [...new Set(list.filter(e => e.translation_key === 'tray').map(e => e.device_id))].sort((a, b) => String(h.devices[a].name).localeCompare(String(h.devices[b].name), undefined, { numeric: true })), out = {};
  for (const e of list) {
    const s = h.states[e.entity_id], a = s.attributes, key = e.translation_key === 'tray' ? `${units.indexOf(e.device_id)}:${(a.slot || +(e.entity_id.match(/\d+$/) || [1])[0]) - 1}` : 'ext:0', none = a.empty || ['unavailable', 'unknown', 'Empty', ''].includes(s.state);
    out[key] ??= { entity: e.entity_id, active: !!a.active, tray: none ? null : { // filament déclaré dans l'imprimante, sans fiche TigerTag
      name: a.color_name || s.state, brand: /^bambu/i.test(s.state) ? 'Bambu Lab' : tl('Sans puce TigerTag'), material: a.type || '', color: hex(a.color) || '#e8e8e4', weight: a.remain >= 0 ? Math.round(a.remain * 10) : 1000, unknown: !(a.remain >= 0),
      tags: 0, body: /^bambu/i.test(s.state) ? 'bambu_grey' : 'custom_no_masterspool', nozzle: range(a.nozzle_temp_min, a.nozzle_temp_max), bed: +a.bed_temp ? String(a.bed_temp) : '—' } };
  }
  return out;
}
// emplacements d'une imprimante Tiger Studio (toutes marques) : 'unité:place' ou 'ext:0' -> { studio, uid, label }
export function studioTrays(sp) {
  const out = {}; let uIdx = 0;
  for (const u of sp?.units || []) {
    const ext = u.kind === 'ext', idx = ext ? 'ext' : uIdx++;
    for (const sl of u.slots || []) {
      const key = ext ? 'ext:0' : `${idx}:${sl.index}`;
      out[key] ??= {
        studio: { brand: sp.brand, printer_id: sp.doc_id, unit_id: u.id, slot_index: sl.index },
        uid: sl.uid || null,
        label: ext ? `${sp.name} · ${tl('Bobine externe')}` : `${sp.name} · ${u.label || `${(u.kind || 'AMS').toUpperCase()} ${idx + 1}`} · ${sl.label || `T${sl.index + 1}`}`,
      };
    }
  }
  return out;
}
// { racks, spools, squad, lowStock } de TigerTag, ou null si l'intégration n'est pas là
export function stock(h) {
  const st = h.states['sensor.tigertag_statistiques']; if (!st?.attributes.racks) return null;
  const racks = Object.values(st.attributes.racks).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(r => ({ id: r.id, name: r.name || 'Rack', levels: r.level_count || 1, positions: r.position_count || 1, depths: r.depth_count || 1, tint: hex(r.color) || undefined, levelNames: r.level_labels, posNames: r.position_labels, locked: (r.locked_slots || []).map(k => String(k).split(/[:,]/)).flatMap(([l, p, d]) => d === undefined ? Array.from({ length: r.depth_count || 1 }, (_, i) => `${l}:${p}:${i}`) : [`${l}:${p}:${d}`]) })); // HA donne [étage, place] pour tous les rangs, ou [étage, place, rang]
  const favs = new Set((h.states['sensor.tigertag_favoris']?.attributes.products || []).map(x => String(x || '').toLowerCase()));
  const seen = new Set(), spools = [];
  for (const k of Object.keys(h.states).filter(k => k.startsWith('sensor.tigertag_')).sort()) {
    const s = h.states[k], a = s.attributes; if (!a.uid || a.capacity_gr === undefined && a.brand === undefined || seen.has(a.uid)) continue; // les deux puces d'une bobine jumelée n'en font qu'une
    seen.add(a.uid); if (a.twin_uid) seen.add(a.twin_uid);
    const w = parseFloat(s.state), colors = (a.online_color_list || []).map(hex).filter(Boolean), name = a.color_name || a.product_name || a.material || tl('Bobine');
    const favKey = [a.brand, a.material, a.color_name || a.product_name].filter(Boolean).join(' ').toLowerCase();
    spools.push({ id: a.uid, twin: a.twin_uid ? String(a.twin_uid).toUpperCase() : undefined, name, brand: a.brand || '', material: a.material || '', color: hex(a.color_hex) || colors[0] || '#888888', colors: colors.length > 1 ? colors : undefined, weight: Number.isFinite(w) ? Math.max(0, Math.round(w)) : 0,
      tags: a.is_digital ? 0 : a.twin_uid ? 2 : 1, body: a.container_id || 'custom_no_masterspool', nozzle: range(a.nozzle_temp_min, a.nozzle_temp_max), bed: range(a.bed_temp_min, a.bed_temp_max), rack: a.rack_id && a.rack_level != null && a.rack_position != null ? `${a.rack_id}:${a.rack_level}:${a.rack_position}:${a.rack_depth || 0}` : null, ams: a.ams_location || null,
      loadedIn: a.loaded_in || undefined, fav: favs.has(favKey) || undefined,
      cap: +a.capacity_gr || 1000, img: a.img_url || null, mismatch: a.slot_mismatch || undefined, from: a.loaded_from?.rackId ? `${a.loaded_from.rackId}:${a.loaded_from.level}:${a.loaded_from.position}:${a.loaded_from.depth || 0}` : undefined }); // from : place de rack quittée pour l'imprimante
  }
  const q = h.states['sensor.tigertag_tigersquad']?.attributes, low = Number(st.attributes.low_stock_threshold);
  return { racks, spools, lowStock: Number.isFinite(low) ? low : 250, squad: q?.tier ? { name: q.display_name || '', tier: q.tier, xp: +q.xp || 0, photo: q.photo_url || null } : null };
}

// Clé `env_sensors` d'une imprimante dans la vue Racks 2D : même règle que tigertag-card.js (`printer_<NOM>` et sous-clés `AMS 1`, `AMS 2`…)
const printerKeyFromEntity = eid => { const m = eid.match(/^sensor\.([^_]+(?:_[^_]+)*?)(?:_ams_|_external)/i); return 'printer_' + (m ? m[1].replace(/_/g, ' ') : eid.split('.')[1].split('_')[0]).toUpperCase(); };
export function printerEnvInfo(h, live, fallbackName, unitCount = 0) {
  if (h && live?.kind === 'ha') {
    const t = Object.values(trays(h, live.id)).map(x => x.entity).sort();
    if (t.length) {
      const amsKeys = [...new Set(t.filter(e => !/external/i.test(e)).map(e => { const m = e.match(/ams_(\d+)/i); return m ? `AMS ${m[1]}` : 'AMS'; }))];
      return { envKey: printerKeyFromEntity(t[0]), amsKeys };
    }
  }
  return { envKey: 'printer_' + String(live?.name || fallbackName || 'PRINTER').toUpperCase(), amsKeys: Array.from({ length: unitCount }, (_, i) => `AMS ${i + 1}`) };
}

// Sondes réglées dans la vue Racks de la carte ou dans l'atelier 3D : racks + imprimantes/AMS
export function probes(h, racks, machineList = []) {
  const ui = h.states['sensor.tigertag_statistiques']?.attributes.ui_settings || {}, out = {};
  const val = id => { const v = parseFloat(h.states[id].state); return Number.isFinite(v) ? v : null; }, above = (v, warn, crit) => v === null || v === undefined ? 'ok' : v >= crit ? 'crit' : v >= warn ? 'warn' : 'ok';
  const makeZone = (key, l, d, c, mUnit = null) => { // mêmes seuils par défaut que la carte
    const [tw, tc, hw, hc] = [c.tWarn ?? 30, c.tCrit ?? 40, c.hWarn ?? 45, c.hCrit ?? 55].map(Number), temp = h.states[c.temp] ? val(c.temp) : undefined, hum = h.states[c.hum] ? val(c.hum) : undefined, unit = h.states[c.temp]?.attributes.unit_of_measurement || '°C', t = above(temp, tw, tc), u = above(hum, hw, hc);
    const why = [t !== 'ok' && tl`température ${num(temp, 1)} ${unit} (seuil ${t === 'crit' ? tc : tw})`, u !== 'ok' && tl`humidité ${Math.round(hum)} % (seuil ${u === 'crit' ? hc : hw})`].filter(Boolean).join(', ');
    return { key, l, d, mUnit, temp, hum, unit, level: [t, u].includes('crit') ? 'crit' : [t, u].includes('warn') ? 'warn' : 'ok', effect: ['blink', 'subtle'].includes(c.effect) ? c.effect : 'pulse', why };
  };
  for (const r of racks) {
    const c = ui.env_sensors?.[`rack_${r.id}`] || {}, sub = c.sub || {}, zones = [makeZone('all', null, null, c)], add = (key, l, d) => { if (sub[key]) zones.push(makeZone(key, l, d, { ...c, ...sub[key] })); };
    for (let l = 0; l < r.levels; l++) { add(`lvl_${l}`, l, null); if (r.depths > 1) for (let d = 0; d < r.depths; d++) add(`lvl_${l}_dep_${d}`, l, d); }
    if (r.depths > 1) for (let d = 0; d < r.depths; d++) if (Array.from({ length: r.levels }, (_, l) => l).some(l => !sub[`lvl_${l}_dep_${d}`])) add(`dep_${d}`, null, d);
    const list = zones.filter(z => z.temp !== undefined || z.hum !== undefined); if (list.length) out[r.id] = { zones: list };
  }
  for (const m of machineList) {
    const c = ui.env_sensors?.[m.envKey] || {}, sub = c.sub || {}, zones = [makeZone('all', null, null, c, null)];
    m.amsKeys.forEach((ak, idx) => { if (sub[ak]) zones.push(makeZone(ak, null, null, { ...c, ...sub[ak] }, idx)); });
    const list = zones.filter(z => z.temp !== undefined || z.hum !== undefined); if (list.length) out[`printer:${m.id}`] = { zones: list };
  }
  return out;
}
// Sondes HA disponibles pour la configuration depuis l'atelier 3D (même filtre que tigertag-card.js)
export function envEntities(h, kind) {
  if (!h?.states) return [];
  return Object.values(h.states).filter(s => {
    if (!s.entity_id.startsWith('sensor.')) return false;
    const dc = s.attributes?.device_class || '', u = s.attributes?.unit_of_measurement || '';
    return kind === 'temp' ? dc === 'temperature' || u === '°C' || u === '°F' : dc === 'humidity' || (u === '%' && /humid|hygro|rh\b/i.test(s.entity_id + ' ' + (s.attributes?.friendly_name || '')));
  }).sort((a, b) => (a.attributes?.friendly_name || a.entity_id).localeCompare(b.attributes?.friendly_name || b.entity_id)).map(s => ({ id: s.entity_id, name: s.attributes?.friendly_name || s.entity_id, state: s.state, unit: s.attributes?.unit_of_measurement || '' }));
}
export const envConfigOf = (h, boxKey) => h?.states['sensor.tigertag_statistiques']?.attributes.ui_settings?.env_sensors?.[boxKey] || {};

// Déplacements et réglages : les mêmes services que la carte TigerTag.
const call = (name, data) => { const h = hass(); return h ? h.callService('tigertag', name, data) : Promise.reject(new Error(tl('Home Assistant ne répond pas'))); };
export const toRack = (uid, slot) => { const [depth, position, level, ...id] = slot.split(':').reverse(); return call('set_spool_rack', { uid, rack_id: id.reverse().join(':'), level: +level, position: +position, depth: +depth }); };
export const toNowhere = uid => call('set_spool_rack', { uid, rack_id: null });
export const toPrinter = (uid, entity, p) => call('set_bambu_ams_filament', { uid, tray_entity_id: entity, ...(p?.tray_info_idx ? { tray_info_idx: p.tray_info_idx, ...(p.name ? { profile_name: p.name } : {}) } : {}) });
export const toStudioPrinter = (uid, slot) => call('set_printer_slot', { uid, ...slot });
export function saveEnvConfig(h, boxKey, cfg) {
  const prev = h?.states['sensor.tigertag_statistiques']?.attributes.ui_settings?.env_sensors || {};
  return call('save_ui_settings', { env_sensors: { ...prev, [boxKey]: cfg } });
}
// Écoute des scans NFC (application compagnon ou TigerHome NFC)
export async function subscribeNfc(fn) { // false : HA réserve cette écoute aux administrateurs
  const h = hass(); if (!h?.connection?.subscribeEvents) return true;
  if (h.user?.is_admin === false) return false;
  try { await h.connection.subscribeEvents(ev => { const uid = String(ev?.data?.uid || '').toUpperCase(); if (uid) fn(uid); }, 'tigertag_nfc_scan'); return true; } catch (e) { console.warn('Scan NFC :', e); return e?.code !== 'unauthorized'; }
}
// profils de filament de cette imprimante pour cette bobine, classés par l'intégration (la même liste que la carte)
export async function profiles(uid, entity) {
  const device = hass()?.entities[entity]?.device_id, read = () => { const c = hass()?.states['sensor.tigertag_statistiques']?.attributes.bambu_profiles?.[device]; return c?.uid === uid ? c.profiles || [] : null; }; if (!device) return [];
  let list = read(); if (list) return list; await call('fetch_bambu_profiles', { device_id: device, uid });
  for (let i = 0; i < 20 && !(list = read()); i++) await new Promise(r => setTimeout(r, 250)); return list || [];
}
// Aménagement gardé dans le compte Home Assistant de l'utilisateur, pour le retrouver sur chaque appareil (même mécanisme que ses préférences d'affichage)
const ws = msg => { const h = hass(); return h?.callWS ? h.callWS(msg) : Promise.reject(new Error(tl('Home Assistant ne répond pas'))); };
export const recall = () => ws({ type: 'frontend/get_user_data', key: 'tigertag-3d' }).then(r => r?.value || null);
export const remember = value => ws({ type: 'frontend/set_user_data', key: 'tigertag-3d', value });
