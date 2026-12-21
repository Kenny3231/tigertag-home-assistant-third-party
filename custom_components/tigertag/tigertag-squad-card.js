// Widget Niveau TigerSquad dédié (image officielle du rang, avec ou sans XP) + éditeur visuel.
class TigerTagSquadCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      entity: "sensor.tigertag_tigersquad",
      xp_entity: "sensor.tigertag_xp",
      supporter_entity: "sensor.tigertag_soutien",
      layout: "card",       // "card" | "compact" | "badge"
      show_xp: true,
      show_avatar: true,
      show_supporter: true,
      show_since: false,
      title: "",
      ...(config || {}),
    };
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return this._config?.layout === "compact" ? 2 : 3; }
  static getStubConfig() {
    return { layout: "card", show_xp: true, show_avatar: true, show_supporter: true };
  }
  static getConfigElement() { return document.createElement("tigertag-squad-card-editor"); }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _update() {
    const c = this._config || TigerTagSquadCard.getStubConfig();
    const sq = this._hass?.states[c.entity || "sensor.tigertag_tigersquad"];
    const xp = this._hass?.states[c.xp_entity || "sensor.tigertag_xp"];
    const sup = this._hass?.states[c.supporter_entity || "sensor.tigertag_soutien"];
    const hash = JSON.stringify([c, sq?.state, sq?.attributes, xp?.state, sup?.state]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, sq, xp, sup);
  }

  _render(c, sq, xp, sup) {
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const a = sq?.attributes || {};
    const tier = String(a.tier || "").toLowerCase();
    const PALETTE = {
      bronze:   { accent: "#c87d4b", glow: "rgba(200,125,75,.28)",  bg: "linear-gradient(135deg,rgba(200,125,75,.18),rgba(200,125,75,.03))" },
      silver:   { accent: "#b6c2cf", glow: "rgba(182,194,207,.28)", bg: "linear-gradient(135deg,rgba(182,194,207,.20),rgba(182,194,207,.04))" },
      gold:     { accent: "#e8b931", glow: "rgba(232,185,49,.32)",  bg: "linear-gradient(135deg,rgba(232,185,49,.22),rgba(232,185,49,.04))" },
      platinum: { accent: "#6fd6e8", glow: "rgba(111,214,232,.34)", bg: "linear-gradient(135deg,rgba(111,214,232,.22),rgba(111,214,232,.04))" },
    };
    const pal = PALETTE[tier] || { accent: "var(--primary-color)", glow: "rgba(128,128,128,.16)", bg: "var(--card-background-color)" };
    const css = `<style>
      ha-card{display:block;overflow:hidden;position:relative;color:var(--primary-text-color);background:${pal.bg};border:1px solid color-mix(in srgb,${pal.accent} 35%,var(--divider-color))}
      .wrap{padding:16px;display:flex;align-items:center;gap:14px}
      .wrap.badge{flex-direction:column;text-align:center;padding:18px 14px;gap:10px}
      .wrap.compact{padding:8px 14px;gap:10px;min-height:56px;box-sizing:border-box}
      .emblem{position:relative;flex:none;display:flex;align-items:center;justify-content:center;border-radius:18px;background:radial-gradient(circle,${pal.glow} 0%,transparent 72%)}
      .wrap.card .emblem{width:76px;height:76px}
      .wrap.badge .emblem{width:92px;height:92px}
      .wrap.compact .emblem{width:40px;height:40px;border-radius:12px}
      .emblem img{width:92%;height:92%;object-fit:contain;filter:drop-shadow(0 4px 10px ${pal.glow})}
      .emblem .fallback{font-size:36px;opacity:.65}
      .wrap.compact .emblem .fallback{font-size:22px}
      .body{min-width:0;flex:1}
      .wrap.compact .body{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap}
      .wrap.compact .id-col{min-width:0;display:flex;flex-direction:column;gap:1px}
      .wrap.badge .body{display:flex;flex-direction:column;align-items:center}
      .kicker{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--secondary-text-color);font-weight:700}
      .wrap.compact .kicker{display:none}
      .tier{font-size:20px;font-weight:800;line-height:1.15;margin-top:2px;color:${pal.accent}}
      .wrap.compact .tier{font-size:14px;margin-top:0;white-space:nowrap}
      .meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}
      .wrap.badge .meta{justify-content:center}
      .wrap.compact .meta{margin-top:0;flex-wrap:nowrap;flex:none}
      .pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--secondary-background-color);border:1px solid var(--divider-color);white-space:nowrap}
      .wrap.compact .pill{font-size:11px;padding:2px 8px}
      .pill.xp{border-color:color-mix(in srgb,${pal.accent} 50%,var(--divider-color))}
      .pill img{width:16px;height:16px;object-fit:contain}
      .wrap.compact .pill img{width:14px;height:14px}
      .who{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--secondary-text-color);margin-top:6px}
      .wrap.compact .who{margin-top:0;font-size:12px;font-weight:600;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .av{width:22px;height:22px;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;flex:none}
      .wrap.compact .av{width:18px;height:18px;font-size:9px}
      .av img{width:100%;height:100%;object-fit:cover}
      .since{font-size:11px;color:var(--secondary-text-color);margin-top:4px}
      .empty{padding:16px;font-size:13px;color:var(--secondary-text-color)}
    </style>`;

    if (!sq || sq.state === "unavailable") {
      return `${css}<ha-card><div class="empty">TigerSquad indisponible — activez la partie sociale dans les options TigerTag.</div></ha-card>`;
    }

    const emblem = a.badge
      ? `<img src="${esc(a.badge)}" alt="${esc(sq.state)}">`
      : `<span class="fallback">🛡️</span>`;

    const xpVal = a.xp ?? (xp && xp.state !== "unavailable" ? xp.state : null);
    const xpHtml = c.show_xp && xpVal != null
      ? `<span class="pill xp">⭐ ${esc(Number(xpVal).toLocaleString("fr-FR"))} XP</span>`
      : "";

    const supCount = Number(sup?.state || 0);
    const supHtml = c.show_supporter && supCount > 0
      ? `<span class="pill">${sup?.attributes?.badge ? `<img src="${esc(sup.attributes.badge)}" alt="">` : "☕"} ×${esc(supCount)}</span>`
      : "";

    const initials = String(a.display_name || "TT").trim().slice(0, 2).toUpperCase();
    const whoHtml = c.show_avatar && (a.display_name || a.photo_url)
      ? `<div class="who">
           <span class="av" style="background:${esc(a.color || "#3a7ca5")}">
             ${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" onerror="this.remove()">` : esc(initials)}
           </span>
           <span>${esc(a.display_name || "")}</span>
         </div>`
      : "";

    const sinceHtml = c.show_since && a.since
      ? `<div class="since">Membre depuis ${esc(String(a.since).slice(0, 10))}</div>`
      : "";

    const layout = ["card", "compact", "badge"].includes(c.layout) ? c.layout : "card";
    const kicker = c.title || "TigerSquad";
    const pills = [xpHtml, supHtml].filter(Boolean).join("");

    const bodyInner = layout === "compact"
      ? `<div class="id-col">${whoHtml}<div class="tier">TigerSquad · ${esc(sq.state)}</div></div>
         ${pills ? `<div class="meta">${pills}</div>` : ""}`
      : `<div class="kicker">${esc(kicker)}</div>
         <div class="tier">${esc(sq.state)}</div>
         ${whoHtml}
         ${pills ? `<div class="meta">${pills}</div>` : ""}
         ${sinceHtml}`;

    return `${css}<ha-card>
      <div class="wrap ${layout}">
        <div class="emblem">${emblem}</div>
        <div class="body">${bodyInner}</div>
      </div>
    </ha-card>`;
  }
}

class TigerTagSquadCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagSquadCard.getStubConfig(), ...(config || {}) };
    this._render();
  }
  set hass(hass) { this._hass = hass; }

  _emit(patch) {
    this._config = { ...this._config, ...patch };
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config }, bubbles: true, composed: true,
    }));
  }

  _render() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._config || {};
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    this.shadowRoot.innerHTML = `<style>
      .form{display:flex;flex-direction:column;gap:12px;padding:8px 0;color:var(--primary-text-color);font-size:14px}
      .row{display:flex;justify-content:space-between;align-items:center;gap:12px}
      .field{display:flex;flex-direction:column;gap:4px}
      label{font-weight:500}
      input[type=text],select{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
      input[type=checkbox]{width:18px;height:18px;accent-color:var(--primary-color);cursor:pointer}
    </style>
    <div class="form">
      <div class="field">
        <label>Style d'affichage</label>
        <select id="layout">
          <option value="card" ${c.layout === "card" ? "selected" : ""}>Carte complète</option>
          <option value="badge" ${c.layout === "badge" ? "selected" : ""}>Badge centré (image mise en avant)</option>
          <option value="compact" ${c.layout === "compact" ? "selected" : ""}>Compact horizontal</option>
        </select>
      </div>
      <div class="field">
        <label>Titre personnalisé (optionnel)</label>
        <input id="title" type="text" placeholder="TigerSquad" value="${esc(c.title || "")}">
      </div>
      <div class="row"><label for="show_xp">Afficher l'XP</label><input id="show_xp" type="checkbox" ${c.show_xp !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_avatar">Afficher mon avatar et pseudo</label><input id="show_avatar" type="checkbox" ${c.show_avatar !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_supporter">Afficher le badge soutien</label><input id="show_supporter" type="checkbox" ${c.show_supporter !== false ? "checked" : ""}></div>
      <div class="row"><label for="show_since">Afficher la date d'ancienneté</label><input id="show_since" type="checkbox" ${c.show_since ? "checked" : ""}></div>
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    $("layout").addEventListener("change", e => this._emit({ layout: e.target.value }));
    $("title").addEventListener("change", e => this._emit({ title: e.target.value }));
    for (const k of ["show_xp", "show_avatar", "show_supporter", "show_since"]) {
      $(k).addEventListener("change", e => this._emit({ [k]: e.target.checked }));
    }
  }
}

if (!customElements.get("tigertag-squad-card-editor")) {
  customElements.define("tigertag-squad-card-editor", TigerTagSquadCardEditor);
}
if (!customElements.get("tigertag-squad-card")) {
  customElements.define("tigertag-squad-card", TigerTagSquadCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tigertag-squad-card",
  name: "TigerTag TigerSquad",
  description: "Badge officiel de votre niveau TigerSquad (avec ou sans XP)",
});
