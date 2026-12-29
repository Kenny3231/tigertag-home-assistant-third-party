import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b12-2";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b12-2";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
// Widget Social TigerTag (lecture seule) : profil, TigerSquad, amis avec avatars, demandes et notifications + éditeur visuel.
class TigerTagSocialCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      show_profile: true,
      show_requests: true,
      show_friends: true,
      show_notifications: true,
      max_notifications: 5,
      ...(config || {}),
    };
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return 5; }
  getGridOptions() { return { rows: 5, columns: 12, min_rows: 2, min_columns: 6 }; }
  static getStubConfig() {
    return { show_profile: true, show_requests: true, show_friends: true, show_notifications: true, max_notifications: 5 };
  }
  static getConfigElement() { return document.createElement("tigertag-social-card-editor"); }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _update() {
    const c = this._config || TigerTagSocialCard.getStubConfig();
    const keys = [
      "sensor.tigertag_tigersquad",
      "sensor.tigertag_xp",
      "sensor.tigertag_soutien",
      "sensor.tigertag_amis",
      "sensor.tigertag_demandes_ami",
      "sensor.tigertag_notifications",
    ];
    const states = Object.fromEntries(keys.map(k => [k, this._hass?.states[k]]));
    const hash = JSON.stringify([c, ttLang(this._hass), keys.map(k => [states[k]?.state, states[k]?.attributes])]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, states);
  }

  _render(c, s) {
    const T = (s, v) => tr(this._hass, s, v);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const initials = name => {
      const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
      return ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase() || "?";
    };
    const avatarHtml = (p, size = 44) => {
      const bg = p.color || "#3a7ca5";
      const inner = p.photo_url
        ? `<img class="photo" src="${esc(p.photo_url)}" alt="" loading="lazy" onerror="this.style.display='none'">`
        : "";
      const badge = p.squad_badge
        ? `<span class="badge"><img src="${esc(p.squad_badge)}" alt=""></span>`
        : "";
      return `<div class="av-wrap" style="--s:${size}px">
        <div class="av" style="background:${esc(bg)}"><span>${esc(initials(p.name))}</span>${inner}</div>${badge}
      </div>`;
    };

    const css = `<style>
      :host{display:block;height:100%}
      ha-card{display:block;height:100%;box-sizing:border-box;padding:16px;border-radius:14px;color:var(--primary-text-color);overflow:auto}
      .profile{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--divider-color)}
      .p-info{min-width:0;flex:1}
      .p-name{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .p-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
      .chip{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;padding:2px 8px;border-radius:12px;background:var(--secondary-background-color);border:1px solid var(--divider-color)}
      .chip img{width:16px;height:16px;object-fit:contain}
      .av-wrap{position:relative;width:var(--s);height:var(--s);flex:none}
      .av{width:100%;height:100%;border-radius:50%;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:calc(var(--s) * .36)}
      .av .photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
      .badge{position:absolute;right:-3px;bottom:-3px;width:calc(var(--s) * .42);height:calc(var(--s) * .42);border-radius:50%;background:var(--card-background-color);display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.35)}
      .badge img{width:85%;height:85%;object-fit:contain}
      h3{margin:14px 0 8px;font-size:13px;color:var(--secondary-text-color);display:flex;justify-content:space-between}
      h3:first-child{margin-top:0}
      .friends{display:grid;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));gap:10px}
      .person{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
      .person .name{font-size:11px;max-width:72px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .reqs{display:flex;flex-wrap:wrap;gap:8px}
      .req{display:inline-flex;align-items:center;gap:8px;padding:4px 10px 4px 4px;border-radius:20px;background:var(--secondary-background-color);font-size:12px;font-weight:600}
      .notes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
      .notes li{font-size:12px;padding:6px 8px;border-radius:8px;background:var(--secondary-background-color);display:flex;justify-content:space-between;gap:8px}
      .notes li.unread{border-left:3px solid var(--primary-color);font-weight:600}
      .empty{font-size:12px;color:var(--secondary-text-color);margin:4px 0}
    </style>`;

    const sq = s["sensor.tigertag_tigersquad"];
    const amis = s["sensor.tigertag_amis"];
    const reqs = s["sensor.tigertag_demandes_ami"];
    const notes = s["sensor.tigertag_notifications"];
    const xp = s["sensor.tigertag_xp"];
    const sup = s["sensor.tigertag_soutien"];

    if (!sq && !amis && !reqs && !notes) {
      return `${css}<ha-card>${T("Partie sociale désactivée — activez-la dans Paramètres → Appareils et services → TigerTag → Configurer.")}</ha-card>`;
    }

    const sqa = sq?.attributes || {};
    const me = {
      name: sqa.display_name || "TigerTag",
      photo_url: sqa.photo_url,
      color: sqa.color,
      squad_badge: sqa.badge,
    };
    const supCount = Number(sup?.state || 0);
    const chips = [
      sq && sq.state !== "unavailable"
        ? `<span class="chip">${sqa.badge ? `<img src="${esc(sqa.badge)}" alt="">` : ""}${esc(T(sq.state))}</span>`
        : "",
      xp && xp.state !== "unavailable" ? `<span class="chip">⭐ ${esc(xp.state)} XP</span>` : "",
      supCount > 0
        ? `<span class="chip">${sup?.attributes?.badge ? `<img src="${esc(sup.attributes.badge)}" alt="">` : "☕"} ${esc(T("Soutien ×{n}", { n: supCount }))}</span>`
        : "",
    ].filter(Boolean).join("");

    const profileSection = c.show_profile !== false
      ? `<div class="profile">${avatarHtml(me, 52)}<div class="p-info"><div class="p-name">${esc(me.name)}</div><div class="p-meta">${chips}</div></div></div>`
      : "";

    const reqPeople = reqs?.attributes?.people || [];
    const reqSection = c.show_requests !== false && reqPeople.length
      ? `<h3><span>${T("Demandes d'ami")}</span><span>${esc(reqPeople.length)}</span></h3>
         <div class="reqs">${reqPeople.map(p => `<div class="req">${avatarHtml(p, 28)}<span>${esc(p.name)}</span></div>`).join("")}</div>`
      : "";

    const friendPeople = amis?.attributes?.people || [];
    const friendsSection = c.show_friends !== false
      ? `<h3><span>${T("Amis")}</span><span>${esc(friendPeople.length)}</span></h3>`
        + (friendPeople.length
          ? `<div class="friends">${friendPeople.map(p =>
              `<div class="person" title="${esc(p.name)}">${avatarHtml(p, 46)}<span class="name">${esc(p.name)}</span></div>`
            ).join("")}</div>`
          : `<p class="empty">${T("Aucun ami pour l'instant.")}</p>`)
      : "";

    const maxNotes = Math.max(1, Number(c.max_notifications) || 5);
    const latest = (notes?.attributes?.latest || []).slice(0, maxNotes);
    const notesSection = c.show_notifications !== false && latest.length
      ? `<h3><span>${T("Notifications")}</span><span>${esc(T("{n} non lue(s)", { n: notes?.state ?? 0 }))}</span></h3>
         <ul class="notes">${latest.map(n =>
           `<li class="${n.read ? "" : "unread"}"><span>${esc(n.from || "TigerTag")} · ${esc(n.type || "")}</span></li>`
         ).join("")}</ul>`
      : "";

    return `${css}<ha-card>${profileSection}${reqSection}${friendsSection}${notesSection}</ha-card>`;
  }
}

class TigerTagSocialCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagSocialCard.getStubConfig(), ...(config || {}) };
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
    this.shadowRoot.innerHTML = `<style>
      .form{display:flex;flex-direction:column;gap:12px;padding:8px 0;color:var(--primary-text-color);font-size:14px}
      .row{display:flex;justify-content:space-between;align-items:center;gap:12px}
      label{font-weight:500}
      input[type=number]{width:72px;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
      input[type=checkbox]{width:18px;height:18px;accent-color:var(--primary-color);cursor:pointer}
    </style>
    <div class="form">
      <div class="row"><label for="show_profile">${T("Afficher mon profil & badges")}</label><input id="show_profile" type="checkbox" ${c.show_profile !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_requests">${T("Afficher les demandes d'ami")}</label><input id="show_requests" type="checkbox" ${c.show_requests !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_friends">${T("Afficher la liste d'amis")}</label><input id="show_friends" type="checkbox" ${c.show_friends !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_notifications">${T("Afficher les notifications")}</label><input id="show_notifications" type="checkbox" ${c.show_notifications !== false ? "checked" : ""}></div>
      <div class="row"><label for="max_notifications">${T("Nombre max de notifications")}</label><input id="max_notifications" type="number" min="1" max="10" value="${Number(c.max_notifications) || 5}"></div>
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    for (const k of ["show_profile", "show_requests", "show_friends", "show_notifications"]) {
      $(k).addEventListener("change", e => this._emit({ [k]: e.target.checked }));
    }
    $("max_notifications").addEventListener("change", e => {
      this._emit({ max_notifications: Math.max(1, Math.min(10, Number(e.target.value) || 5)) });
    });
  }
}

if (!customElements.get("tigertag-social-card-editor")) {
  customElements.define("tigertag-social-card-editor", TigerTagSocialCardEditor);
}
if (!customElements.get("tigertag-social-card")) {
  customElements.define("tigertag-social-card", TigerTagSocialCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tigertag-social-card",
  name: "TigerTag Social",
  description: tr(undefined, "Profil, TigerSquad, amis (avec avatars) et notifications"),
});
