import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b12-2";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b12-2";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
// Widget Quêtes TigerTag (lecture seule) : missions du jour, série, niveau TigerSquad + éditeur visuel.
const DEFAULT_TITLE = "Quêtes du jour";
// Libellés de quest_labels.py : le backend n'expose pas l'identifiant, on reconnaît le texte français.
const MISSIONS = [
  "Ouvre l'application",
  "Trouve un filament {brand} dans le catalogue",
  "Filtre le catalogue sur le {material}",
  "Jette un œil au stock d’un ami",
  "Mets une bobine en favori",
  "Mets à jour le poids d’une bobine",
  "Crée une liste d’envies",
  "Range une bobine dans un rack",
  "Ajoute une note sur une bobine",
  "Ouvre la caméra d’une imprimante",
  "Trie le tableau de l’inventaire",
  "Lis les Nouveautés",
  "Essaie une imprimante de démo",
  "Passe en mode clair",
  "Fixe un stock minimum",
  "Partage ton lien ami",
];
function missionLabel(hass, label) {
  for (const tpl of MISSIONS) {
    // aucun caractère spécial de regex dans les gabarits, hors {brand} / {material}
    const m = String(label).match(new RegExp("^" + tpl.replace(/\{(\w+)\}/, "(?<$1>.+)") + "$"));
    if (m) return tr(hass, tpl, m.groups);
  }
  return label;
}

class TigerTagQuestsCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      entity: "sensor.tigertag_quetes",
      show_avatar: true,
      show_squad: true,
      show_streak: true,
      ...(config || {}),
    };
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return 4; }
  getGridOptions() { return { rows: 4, columns: 12, min_rows: 2, min_columns: 6 }; }
  static getStubConfig() {
    return { show_avatar: true, show_squad: true, show_streak: true };
  }
  static getConfigElement() { return document.createElement("tigertag-quests-card-editor"); }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _update() {
    const c = this._config || TigerTagQuestsCard.getStubConfig();
    const e = this._hass?.states[c.entity || "sensor.tigertag_quetes"];
    const hash = JSON.stringify([c, ttLang(this._hass), e?.state, e?.attributes]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, e);
  }

  _render(c, e) {
    const T = (s, v) => tr(this._hass, s, v);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const css = `<style>
      :host{display:block;height:100%}
      ha-card{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:16px;border-radius:14px;color:var(--primary-text-color);overflow:auto}
      .head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      .who{display:flex;align-items:center;gap:8px}
      .av{width:28px;height:28px;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#fff;flex:none;background:var(--primary-color)}
      .av img{width:100%;height:100%;object-fit:cover}
      h2{margin:0;font-size:16px}
      .squad{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:3px 10px;border-radius:12px;background:var(--secondary-background-color);border:2px solid var(--tier,var(--divider-color))}
      .squad img{width:18px;height:18px;object-fit:contain}
      .bronze{--tier:#b87333}.silver{--tier:#aab4be}.gold{--tier:#e3b341}.platinum{--tier:#7fd1e0}
      progress{width:100%;height:8px;margin:12px 0 4px;accent-color:#1f9d77}
      ul{list-style:none;margin:8px 0;padding:0}li{padding:5px 0;font-size:14px}
      li.done{color:var(--secondary-text-color);text-decoration:line-through}
      .foot{display:flex;gap:16px;font-size:12px;color:var(--secondary-text-color);margin-top:6px}
    </style>`;
    if (!e || e.state === "unavailable") return `${css}<ha-card>${T("Quêtes TigerTag indisponibles (activez la partie sociale dans les options TigerTag)")}</ha-card>`;
    const a = e.attributes;
    const TIERS = { bronze: "Bronze", silver: "Argent", gold: "Or", platinum: "Platine" };
    const initials = (a.display_name || "TT").trim().slice(0, 2).toUpperCase();
    const avatar = c.show_avatar !== false
      ? (a.photo_url
        ? `<span class="av"><img src="${esc(a.photo_url)}" alt="" loading="lazy" onerror="this.remove()"></span>`
        : (a.display_name ? `<span class="av" style="background:${esc(a.color || "var(--primary-color)")}">${esc(initials)}</span>` : ""))
      : "";
    const badgeImg = a.squad_badge ? `<img src="${esc(a.squad_badge)}" alt="">` : "";
    const squad = c.show_squad !== false
      ? (a.squad_tier
        ? `<span class="squad ${esc(a.squad_tier)}">${badgeImg}TigerSquad ${esc(T(TIERS[a.squad_tier] || a.squad_tier))}${a.squad_xp != null ? ` · ${esc(a.squad_xp)} XP` : ""}</span>`
        : `<span class="squad">${T("Hors TigerSquad")}</span>`)
      : "";
    const body = a.day_started
      ? `<progress max="${esc(a.total)}" value="${esc(e.state)}"></progress>
         <div>${esc(e.state)} / ${esc(a.total)}${a.complete ? ` — ${T("série complète")} 🎉` : ""}</div>
         <ul>${(a.missions || []).map(m => `<li class="${m.done ? "done" : ""}">${m.done ? "✅" : "⬜"} ${esc(missionLabel(this._hass, m.label))}</li>`).join("")}</ul>`
      : `<p>${T("Journée pas commencée : ouvrez Tiger Studio pour recevoir vos missions.")}</p>`;
    const foot = c.show_streak !== false
      ? `<div class="foot"><span>🔥 ${esc(T("Série : {n} j", { n: a.streak ?? 0 }))}</span><span>🏆 ${esc(T("Record : {n} j", { n: a.best_streak ?? 0 }))}</span></div>`
      : "";
    return `${css}<ha-card><div class="head"><div class="who">${avatar}<h2>${esc(!c.title || c.title === DEFAULT_TITLE ? T(DEFAULT_TITLE) : c.title)}</h2></div>${squad}</div>${body}${foot}</ha-card>`;
  }
}

class TigerTagQuestsCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagQuestsCard.getStubConfig(), ...(config || {}) };
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    if (this._config && ttLang(hass) !== this._lang) this._render();
  }

  _emit(patch) {
    this._config = { ...this._config, ...patch };
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config }, bubbles: true, composed: true,
    }));
  }

  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._lang = ttLang(this._hass);
    const T = s => tr(this._hass, s);
    const c = this._config || {};
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    this.shadowRoot.innerHTML = `<style>
      .form{display:flex;flex-direction:column;gap:12px;padding:8px 0;color:var(--primary-text-color);font-size:14px}
      .row{display:flex;justify-content:space-between;align-items:center;gap:12px}
      .field{display:flex;flex-direction:column;gap:4px}
      label{font-weight:500}
      input[type=text]{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
      input[type=checkbox]{width:18px;height:18px;accent-color:var(--primary-color);cursor:pointer}
    </style>
    <div class="form">
      <div class="field">
        <label>${T("Titre de la carte")}</label>
        <input id="title" type="text" value="${esc(!c.title || c.title === DEFAULT_TITLE ? T(DEFAULT_TITLE) : c.title)}">
      </div>
      <div class="row"><label for="show_avatar">${T("Afficher mon avatar")}</label><input id="show_avatar" type="checkbox" ${c.show_avatar !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_squad">${T("Afficher le badge TigerSquad")}</label><input id="show_squad" type="checkbox" ${c.show_squad !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_streak">${T("Afficher la série et le record")}</label><input id="show_streak" type="checkbox" ${c.show_streak !== false ? "checked" : ""}></div>
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    $("title").addEventListener("change", e => this._emit({ title: e.target.value }));
    for (const k of ["show_avatar", "show_squad", "show_streak"]) {
      $(k).addEventListener("change", e => this._emit({ [k]: e.target.checked }));
    }
  }
}

if (!customElements.get("tigertag-quests-card-editor")) {
  customElements.define("tigertag-quests-card-editor", TigerTagQuestsCardEditor);
}
if (!customElements.get("tigertag-quests-card")) {
  customElements.define("tigertag-quests-card", TigerTagQuestsCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tigertag-quests-card",
  name: tr(undefined, "TigerTag Quêtes"),
  description: tr(undefined, "Quêtes du jour et niveau TigerSquad"),
});
