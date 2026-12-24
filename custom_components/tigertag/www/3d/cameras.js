// Caméras des imprimantes Bambu Lab sur l'écran d'un portable : vidéo directe quand l'imprimante en a une (WebRTC, comme les cartes de HA), sinon une image par seconde.
// Tout passe par le Home Assistant de l'utilisateur, avec sa session ; un flux n'est ouvert que tant que l'écran le montre.
import { printers, working } from './ha.js';
import { tl } from './i18n.js';

export const MAX_CAMS = 4, DISPLAYS = { auto: tl('Automatique'), cote: tl('Côte à côte'), pile: tl('L’une au-dessus de l’autre'), grille: tl('Grille 2 × 2'), vedette: tl('Une grande, les autres en petit') };
// réglage relu d'un aménagement -> { ids: [imprimante HA, …], view }, ou null
export const cleanCams = c => Array.isArray(c?.ids) ? { ids: [...new Set(c.ids)].filter(id => typeof id === 'string' && /^[\w-]{1,64}$/.test(id)).slice(0, MAX_CAMS), view: Object.hasOwn(DISPLAYS, c.view) ? c.view : 'auto' } : null;
// imprimantes qui ont une caméra dans HA ; « image » : option « caméra en image » de l'intégration bambu_lab
export function cameras(h) {
  const eyes = Object.values(h?.entities || {}).filter(e => e.platform === 'bambu_lab' && (e.entity_id.startsWith('camera.') || (e.entity_id.startsWith('image.') && e.translation_key === 'p1p_camera'))).map(e => [e.device_id, e.entity_id]).sort((a, b) => a[1].localeCompare(b[1]));
  return eyes.length ? printers(h).map(p => ({ ...p, entity: eyes.find(([id]) => id === p.id)?.[1] })).filter(p => p.entity) : [];
}

const el = (tag, className = '') => Object.assign(document.createElement(tag), { className });
class Tile {
  constructor() { this.el = el('div', 'camera'); this.msg = el('p'); this.name = el('b'); this.state = el('span'); const foot = el('div', 'nom'); foot.append(this.name, this.state); this.el.append(this.msg, foot); this.run = null; this.still = false; }
  update(h, p, asleep) { // p : imprimante de cameras(), undefined si elle n'est plus dans HA
    const st = p && h.states[p.entity], ok = !!st && !p.off && !['unavailable', 'unknown'].includes(st.state); this.h = h; this.entity = p?.entity;
    if (!ok) this.still = false; if (!ok || asleep) this.stop(); else if (!this.run) this.start(st);
    this.name.textContent = p ? p.name : tl('Non reliée'); this.state.textContent = !p ? '' : tl(p.status) + (working(p) && p.pct !== null ? ` · ${Math.round(p.pct)} %` : '');
    this.msg.textContent = this.pic ? '' : ok ? tl('Chargement…') : !p || p.off ? tl('Hors ligne') : tl('Caméra indisponible');
  }
  show(pic) { if (this.pic === pic) return; this.pic?.remove(); this.pic = pic; this.el.prepend(pic); this.msg.textContent = ''; }
  hide() { this.pic?.remove(); this.pic = null; }
  start(st) {
    const run = this.run = {}; if (this.still || !(st.attributes.supported_features & 2) || !this.entity.startsWith('camera.')) return this.poll(run); // 2 : la caméra a un vrai flux vidéo
    this.live(run).catch(e => { console.warn('Caméra :', e?.message || e); this.broken(run); });
  }
  stop() { const run = this.run; this.run = null; this.hide(); if (!run) return; clearTimeout(run.limit); run.pc?.close(); try { run.off?.()?.catch?.(() => { /* HA a déjà fermé la session */ }); } catch { /* connexion à HA perdue */ } }
  broken(run) { if (this.run !== run) return; this.still = !run.seen; this.stop(); } // jamais vue : on passe aux images ; coupée : la prochaine relecture la relance
  async live(run) {
    const { h, entity } = this, id = { entity_id: entity }, late = () => this.run !== run, wait = []; run.limit = setTimeout(() => this.broken(run), 15000);
    const cfg = await h.callWS({ type: 'camera/webrtc/get_client_config', ...id }); if (late()) return;
    const pc = run.pc = new RTCPeerConnection(cfg.configuration), video = Object.assign(el('video'), { muted: true, autoplay: true, playsInline: true }); let session = '';
    const send = candidate => h.callWS({ type: 'camera/webrtc/candidate', ...id, session_id: session, candidate }).catch(() => { /* session finie */ });
    pc.onicecandidate = e => { if (!e.candidate?.candidate) return; const c = e.candidate.toJSON(); if (session) send(c); else wait.push(c); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.broken(run); };
    pc.ontrack = e => { video.srcObject = new MediaStream([e.track]); video.play().catch(() => { /* autoplay s'en charge */ }); };
    video.onplaying = () => { if (late()) return; run.seen = true; clearTimeout(run.limit); this.show(video); };
    if (cfg.dataChannel) pc.createDataChannel(cfg.dataChannel); pc.addTransceiver('video', { direction: 'recvonly' });
    await pc.setLocalDescription(await pc.createOffer()); if (late()) return;
    const off = await h.connection.subscribeMessage(m => {
      if (late()) return;
      if (m.type === 'session') { session = m.session_id; wait.splice(0).forEach(send); }
      else if (m.type === 'answer') pc.setRemoteDescription({ type: 'answer', sdp: m.answer }).catch(() => this.broken(run));
      else if (m.type === 'candidate') pc.addIceCandidate(m.candidate.sdpMid || m.candidate.sdpMLineIndex != null ? m.candidate : { candidate: m.candidate.candidate, sdpMid: '0' }).catch(() => { /* chemin réseau inutilisable */ });
      else if (m.type === 'error') this.broken(run);
    }, { type: 'camera/webrtc/offer', ...id, offer: pc.localDescription.sdp }, { resubscribe: false });
    if (late()) off(); else run.off = off;
  }
  poll(run) { // une image à la fois : un flux continu par caméra occuperait toutes les connexions du navigateur vers HA
    const img = el('img'), late = () => this.run !== run, next = ms => { run.limit = setTimeout(load, ms); }; img.alt = '';
    const load = () => { const src = this.h.states[this.entity]?.attributes.entity_picture; if (src) img.src = `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`; else next(5000); };
    img.onload = () => { if (late()) return; this.show(img); next(1000); }; img.onerror = () => { if (late()) return; this.hide(); next(5000); }; load();
  }
}

// la page affichée derrière l'écran : { el, update(h, réglage), stop() }
export function wall() {
  const page = el('div', 'cameras'), empty = el('p'), tiles = new Map(); let hidden = 0; empty.textContent = tl('Aucune caméra choisie');
  return { el: page, stop() { tiles.forEach(t => t.stop()); tiles.clear(); page.replaceChildren(); }, update(h, { ids, view }, tall) { // tall : écran en portrait
    const list = cameras(h), n = ids.length; hidden = document.hidden ? hidden || Date.now() : 0; const asleep = hidden && Date.now() - hidden > 60000; // onglet oublié en arrière-plan : on libère les caméras
    for (const [id, t] of tiles) if (!ids.includes(id)) { t.stop(); t.el.remove(); tiles.delete(id); }
    page.dataset.view = n < 2 ? 'cote' : view === 'auto' ? tall ? 'pile' : n === 2 ? 'cote' : 'grille' : view; page.classList.toggle('haut', !!tall); page.style.setProperty('--n', Math.max(1, n - 1)); if (n) empty.remove(); else page.append(empty);
    ids.forEach((id, i) => { // l'ordre passe par le style : déplacer une vidéo dans la page la mettrait en pause
      let t = tiles.get(id); if (!t) { tiles.set(id, t = new Tile()); page.append(t.el); } t.el.style.order = i; t.el.classList.toggle('une', !i); t.el.classList.toggle('seule', i === n - 1 && n % 2 === 1); t.update(h, list.find(p => p.id === id), asleep);
    });
  } };
}
