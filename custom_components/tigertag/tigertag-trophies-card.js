import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b12-2";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b12-2";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
// Album des trophées TigerTag (lecture seule) avec filtres obtenus/manquants + éditeur visuel.
const DEFAULT_TITLE = "Trophées";

class TigerTagTrophiesCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      entity: "sensor.tigertag_trophees",
      show_earned: true,
      show_missing: true,
      show_filters: true,
      show_progress: true,
      ...(config || {}),
    };
    this._filter = null; // null = suit show_earned / show_missing de la config
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return 6; }
  getGridOptions() { return { rows: 6, columns: 12, min_rows: 3, min_columns: 6 }; }
  static getStubConfig() {
    return { show_earned: true, show_missing: true, show_filters: true, show_progress: true };
  }
  static getConfigElement() { return document.createElement("tigertag-trophies-card-editor"); }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _update() {
    const c = this._config || TigerTagTrophiesCard.getStubConfig();
    const e = this._hass?.states[c.entity || "sensor.tigertag_trophees"];
    const album = e?.attributes?.album || [];
    const imgs = album.filter(t => t.img).length;
    const hash = JSON.stringify([c, ttLang(this._hass), this._filter, e?.state, e?.attributes?.last_date || "", album.length, imgs]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, e);
    this.shadowRoot.querySelectorAll("[data-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        this._filter = btn.dataset.filter;
        this._hash = null;
        this._update();
      });
    });
  }

  _render(c, e) {
    const T = (s, v) => tr(this._hass, s, v);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const css = `<style>
      :host{display:block;height:100%}
      ha-card{display:block;height:100%;box-sizing:border-box;padding:16px;border-radius:14px;color:var(--primary-text-color);overflow:auto}
      .top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      h2{margin:0;font-size:17px;font-weight:700;display:flex;align-items:center;gap:8px}
      .count{font-size:13px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--secondary-background-color);border:1px solid var(--divider-color)}
      .bar{height:7px;border-radius:999px;background:var(--secondary-background-color);overflow:hidden;margin:10px 0 4px}
      .bar > span{display:block;height:100%;background:linear-gradient(90deg,#1f9d77,#e8b931);border-radius:999px;transition:width .3s ease}
      .filters{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 4px}
      .fbtn{border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--primary-text-color);border-radius:999px;padding:4px 11px;font-size:12px;font-weight:600;cursor:pointer;transition:all .15s ease}
      .fbtn.active{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      h3{margin:14px 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--secondary-text-color);display:flex;justify-content:space-between;border-bottom:1px solid var(--divider-color);padding-bottom:4px}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px}
      figure{margin:0;padding:8px 6px;border-radius:12px;text-align:center;font-size:11px;background:var(--secondary-background-color);border:1px solid var(--divider-color);transition:transform .15s ease,box-shadow .15s ease}
      figure.earned{border-color:color-mix(in srgb,#e8b931 45%,var(--divider-color))}
      figure:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.18)}
      .pic{height:64px;display:flex;align-items:center;justify-content:center;font-size:30px}
      img{max-width:64px;max-height:64px;object-fit:contain}
      figcaption{margin-top:4px;line-height:1.25;font-weight:600}
      .todo{opacity:.65}.todo img{filter:grayscale(1) contrast(.8);opacity:.65}
      .empty{font-size:13px;color:var(--secondary-text-color);text-align:center;padding:18px 8px}
    </style>`;

    if (!e || e.state === "unavailable") {
      return `${css}<ha-card>${T("Trophées TigerTag indisponibles (activez la partie sociale dans les options TigerTag).")}</ha-card>`;
    }

    const album = e.attributes.album || [];
    const earnedCount = album.filter(t => t.earned).length;
    const missingCount = album.length - earnedCount;
    const pct = album.length ? Math.round((earnedCount / album.length) * 100) : 0;

    // Filtre actif : bouton rapide si cliqué, sinon config éditeur
    const activeMode = this._filter || (
      c.show_earned !== false && c.show_missing !== false ? "all"
        : c.show_earned !== false ? "earned"
          : c.show_missing !== false ? "missing" : "none"
    );
    const visible = album.filter(t =>
      activeMode === "all" ? true
        : activeMode === "earned" ? t.earned
          : activeMode === "missing" ? !t.earned : false
    );

    const families = new Map();
    for (const t of visible) {
      if (!families.has(t.family)) families.set(t.family, []);
      families.get(t.family).push(t);
    }

    const figure = t => `<figure class="${t.earned ? "earned" : "todo"}" title="${esc(t.how || t.name)}">
      <div class="pic">${t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy">` : t.earned ? "🏆" : "?"}</div>
      <figcaption>${esc(t.name)}</figcaption>
    </figure>`;

    const filtersHtml = c.show_filters !== false ? `<div class="filters">
      <button class="fbtn ${activeMode === "all" ? "active" : ""}" data-filter="all">${T("Tous ({n})", { n: album.length })}</button>
      <button class="fbtn ${activeMode === "earned" ? "active" : ""}" data-filter="earned">🏆 ${T("Obtenus ({n})", { n: earnedCount })}</button>
      <button class="fbtn ${activeMode === "missing" ? "active" : ""}" data-filter="missing">🔒 ${T("Manquants ({n})", { n: missingCount })}</button>
    </div>` : "";

    const progressHtml = c.show_progress !== false
      ? `<div class="bar" title="${pct}%"><span style="width:${pct}%"></span></div>`
      : "";

    const sections = families.size
      ? [...families].map(([name, list]) =>
          `<h3><span>${esc(name === "Événements" ? T("Événements") : name)}</span><span>${list.filter(t => t.earned).length}/${list.length}</span></h3>
           <div class="grid">${list.map(figure).join("")}</div>`
        ).join("")
      : `<div class="empty">${T("Aucun trophée à afficher avec ce filtre.")}</div>`;

    return `${css}<ha-card>
      <div class="top">
        <h2>🏆 ${esc(!c.title || c.title === DEFAULT_TITLE ? T(DEFAULT_TITLE) : c.title)}</h2>
        <span class="count">${esc(e.state)} / ${esc(e.attributes.total ?? album.length)} · ${pct}%</span>
      </div>
      ${progressHtml}
      ${filtersHtml}
      ${sections}
    </ha-card>`;
  }
}

class TigerTagTrophiesCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagTrophiesCard.getStubConfig(), ...(config || {}) };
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
      <div class="row"><label for="show_earned">${T("Afficher les trophées obtenus")}</label><input id="show_earned" type="checkbox" ${c.show_earned !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_missing">${T("Afficher les trophées manquants")}</label><input id="show_missing" type="checkbox" ${c.show_missing !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_filters">${T("Afficher les boutons de filtre rapide")}</label><input id="show_filters" type="checkbox" ${c.show_filters !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_progress">${T("Afficher la barre de progression")}</label><input id="show_progress" type="checkbox" ${c.show_progress !== false ? "checked" : ""}></div>
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    $("title").addEventListener("change", e => this._emit({ title: e.target.value }));
    for (const k of ["show_earned", "show_missing", "show_filters", "show_progress"]) {
      $(k).addEventListener("change", e => this._emit({ [k]: e.target.checked }));
    }
  }
}

if (!customElements.get("tigertag-trophies-card-editor")) {
  customElements.define("tigertag-trophies-card-editor", TigerTagTrophiesCardEditor);
}
if (!customElements.get("tigertag-trophies-card")) {
  customElements.define("tigertag-trophies-card", TigerTagTrophiesCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tigertag-trophies-card",
  name: tr(undefined, "TigerTag Trophées"),
  description: tr(undefined, "Album des trophées avec filtres obtenus / manquants"),
});
