import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b12-2";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b12-2";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
// Widget Niveau TigerSquad dédié — 100 % personnalisable + aligné sur la grille HA Sections.
class TigerTagSquadCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      entity: "sensor.tigertag_tigersquad",
      xp_entity: "sensor.tigertag_xp",
      supporter_entity: "sensor.tigertag_soutien",
      layout: "card",         // "card" | "compact" | "badge"
      icon_size: "auto",      // "auto" | "small" | "medium" | "large" | "xl"
      show_icon: true,
      show_title: true,
      show_tier: true,
      show_avatar: true,
      show_name: true,
      show_xp: true,
      show_supporter: true,
      show_since: false,
      show_background: true,
      title: "",
      ...(config || {}),
    };
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return this._config?.layout === "compact" ? 1 : 2; }

  getGridOptions() {
    const c = this._config || {};
    const layout = c.layout || "card";
    const onlyIcon = c.show_icon !== false
      && c.show_title === false && c.show_tier === false
      && c.show_avatar === false && c.show_name === false
      && c.show_xp === false && c.show_supporter === false && !c.show_since;
    if (onlyIcon) {
      return { rows: 2, columns: 3, min_rows: 1, min_columns: 2 };
    }
    if (layout === "compact") {
      return { rows: 1, columns: 12, min_rows: 1, min_columns: 4 };
    }
    if (layout === "badge") {
      return { rows: 3, columns: 6, min_rows: 1, min_columns: 3 };
    }
    return { rows: 2, columns: 12, min_rows: 1, min_columns: 4 };
  }

  static getStubConfig() {
    return {
      layout: "card",
      icon_size: "auto",
      show_icon: true,
      show_title: true,
      show_tier: true,
      show_avatar: true,
      show_name: true,
      show_xp: true,
      show_supporter: true,
      show_since: false,
      show_background: true,
    };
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
    const hash = JSON.stringify([c, ttLang(this._hass), sq?.state, sq?.attributes, xp?.state, sup?.state]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, sq, xp, sup);
  }

  _render(c, sq, xp, sup) {
    const T = (s, v) => tr(this._hass, s, v);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const a = sq?.attributes || {};
    const tier = String(a.tier || "").toLowerCase();
    const PALETTE = {
      bronze:   { accent: "#c87d4b", glow: "rgba(200,125,75,.30)",  bg: "linear-gradient(135deg,rgba(200,125,75,.18),rgba(200,125,75,.03))" },
      silver:   { accent: "#b6c2cf", glow: "rgba(182,194,207,.30)", bg: "linear-gradient(135deg,rgba(182,194,207,.20),rgba(182,194,207,.04))" },
      gold:     { accent: "#e8b931", glow: "rgba(232,185,49,.34)",  bg: "linear-gradient(135deg,rgba(232,185,49,.22),rgba(232,185,49,.04))" },
      platinum: { accent: "#6fd6e8", glow: "rgba(111,214,232,.36)", bg: "linear-gradient(135deg,rgba(111,214,232,.22),rgba(111,214,232,.04))" },
    };
    const pal = PALETTE[tier] || { accent: "var(--primary-color)", glow: "rgba(128,128,128,.16)", bg: "var(--card-background-color)" };
    const layout = ["card", "compact", "badge"].includes(c.layout) ? c.layout : "card";

    const showIcon = c.show_icon !== false;
    const showTitle = c.show_title !== false;
    const showTier = c.show_tier !== false;
    const showAvatar = c.show_avatar !== false;
    const showName = c.show_name !== false;
    const showXp = c.show_xp !== false;
    const showSup = c.show_supporter !== false;
    const showSince = Boolean(c.show_since);
    const showBg = c.show_background !== false;

    const xpVal = a.xp ?? (xp && xp.state !== "unavailable" ? xp.state : null);
    const xpHtml = showXp && xpVal != null
      ? `<span class="pill xp">⭐ ${esc(Number(xpVal).toLocaleString(this._hass?.locale?.language || this._hass?.language))} XP</span>`
      : "";

    const supCount = Number(sup?.state || 0);
    const supHtml = showSup && supCount > 0
      ? `<span class="pill">${sup?.attributes?.badge ? `<img src="${esc(sup.attributes.badge)}" alt="">` : "☕"} ×${esc(supCount)}</span>`
      : "";

    const initials = String(a.display_name || "TT").trim().slice(0, 2).toUpperCase();
    const avatarEl = showAvatar && (a.photo_url || a.display_name)
      ? `<span class="av" style="background:${esc(a.color || "#3a7ca5")}">
           ${a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" onerror="this.remove()">` : esc(initials)}
         </span>`
      : "";
    const nameEl = showName && a.display_name ? `<span class="uname">${esc(a.display_name)}</span>` : "";
    const whoHtml = (avatarEl || nameEl) ? `<div class="who">${avatarEl}${nameEl}</div>` : "";

    const kickerHtml = showTitle ? `<div class="kicker">${esc(c.title || "TigerSquad")}</div>` : "";
    const tierHtml = showTier ? `<div class="tier">${esc(T(sq?.state || ""))}</div>` : "";
    const sinceHtml = showSince && a.since ? `<div class="since">${esc(T("Membre depuis {date}", { date: String(a.since).slice(0, 10) }))}</div>` : "";
    const pills = [xpHtml, supHtml].filter(Boolean).join("");
    const metaHtml = pills ? `<div class="meta">${pills}</div>` : "";

    const hasBody = Boolean(kickerHtml || tierHtml || whoHtml || metaHtml || sinceHtml);
    const iconOnly = showIcon && !hasBody;

    // Taille du logo adaptée automatiquement à la hauteur du conteneur (ou forcée par l'utilisateur)
    const SIZE_MAP = {
      small: "36px",
      medium: "56px",
      large: "80px",
      xl: "112px",
    };
    const autoSize = iconOnly
      ? "min(82cqh, 82cqw, 140px)"
      : layout === "compact"
        ? "clamp(32px, 74cqh, 48px)"
        : layout === "badge"
          ? "clamp(48px, 46cqh, 112px)"
          : "clamp(42px, 68cqh, 88px)";
    const iconPx = SIZE_MAP[c.icon_size] || autoSize;

    const cardBg = showBg
      ? `background:${pal.bg};border:1px solid color-mix(in srgb,${pal.accent} 35%,var(--divider-color))`
      : `background:transparent;border:none;box-shadow:none`;

    const css = `<style>
      :host{display:block;height:100%}
      ha-card{display:flex;align-items:center;justify-content:center;height:100%;width:100%;box-sizing:border-box;overflow:hidden;position:relative;border-radius:14px;color:var(--primary-text-color);container-type:size;${cardBg}}
      .wrap{width:100%;height:100%;box-sizing:border-box;padding:10px 14px;display:flex;align-items:center;justify-content:center;gap:12px}
      .wrap.card{justify-content:flex-start}
      .wrap.compact{padding:6px 12px;gap:10px;justify-content:flex-start}
      .wrap.badge{flex-direction:column;text-align:center;padding:10px;gap:6px}
      .wrap.icon-only{padding:6px;justify-content:center}
      .emblem{position:relative;flex:none;width:${iconPx};height:${iconPx};display:flex;align-items:center;justify-content:center;border-radius:22%;background:radial-gradient(circle,${pal.glow} 0%,transparent 72%)}
      .emblem img{width:94%;height:94%;object-fit:contain;filter:drop-shadow(0 4px 10px ${pal.glow})}
      .emblem .fallback{font-size:calc(${iconPx} * 0.55);line-height:1;opacity:.7}
      .body{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center;gap:3px}
      .wrap.badge .body{flex:0 1 auto;align-items:center;gap:4px}
      .wrap.compact .body{flex-direction:row;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap}
      .id-col{min-width:0;display:flex;flex-direction:column;gap:1px}
      .kicker{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--secondary-text-color);font-weight:700;line-height:1.1}
      .tier{font-size:clamp(15px,2.2cqh + 12px,21px);font-weight:800;line-height:1.15;color:${pal.accent}}
      .wrap.compact .tier{font-size:14px;white-space:nowrap}
      .who{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--primary-text-color);min-width:0}
      .wrap.compact .who{font-size:12px}
      .uname{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .av{width:22px;height:22px;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;flex:none}
      .wrap.compact .av{width:20px;height:20px;font-size:9px}
      .av img{width:100%;height:100%;object-fit:cover}
      .meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
      .wrap.badge .meta{justify-content:center}
      .wrap.compact .meta{flex-wrap:nowrap;flex:none}
      .pill{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--secondary-background-color);border:1px solid var(--divider-color);white-space:nowrap}
      .wrap.compact .pill{font-size:11px;padding:2px 8px}
      .pill.xp{border-color:color-mix(in srgb,${pal.accent} 50%,var(--divider-color))}
      .pill img{width:15px;height:15px;object-fit:contain}
      .since{font-size:11px;color:var(--secondary-text-color)}
      .empty{padding:12px;font-size:13px;color:var(--secondary-text-color);text-align:center}
    </style>`;

    if (!sq || sq.state === "unavailable") {
      return `${css}<ha-card><div class="empty">${T("TigerSquad indisponible — activez la partie sociale dans les options TigerTag.")}</div></ha-card>`;
    }

    const emblemHtml = showIcon
      ? `<div class="emblem">${a.badge ? `<img src="${esc(a.badge)}" alt="${esc(T(sq.state))}">` : `<span class="fallback">🛡️</span>`}</div>`
      : "";

    let bodyHtml = "";
    if (hasBody) {
      if (layout === "compact") {
        const left = [kickerHtml, whoHtml, tierHtml, sinceHtml].filter(Boolean).join("");
        bodyHtml = `<div class="body">${left ? `<div class="id-col">${left}</div>` : ""}${metaHtml}</div>`;
      } else {
        bodyHtml = `<div class="body">${kickerHtml}${tierHtml}${whoHtml}${metaHtml}${sinceHtml}</div>`;
      }
    }

    return `${css}<ha-card>
      <div class="wrap ${layout}${iconOnly ? " icon-only" : ""}">
        ${emblemHtml}
        ${bodyHtml}
      </div>
    </ha-card>`;
  }
}

class TigerTagSquadCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagSquadCard.getStubConfig(), ...(config || {}) };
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
    const checks = [
      ["show_icon", "Afficher l'icône / emblème du rang"],
      ["show_title", "Afficher le titre (TigerSquad)"],
      ["show_tier", "Afficher le niveau (Bronze, Argent, Or, Platine)"],
      ["show_avatar", "Afficher la photo d'avatar"],
      ["show_name", "Afficher le pseudo"],
      ["show_xp", "Afficher l'XP"],
      ["show_supporter", "Afficher le badge soutien ☕"],
      ["show_since", "Afficher la date d'ancienneté"],
      ["show_background", "Afficher le fond et la bordure colorée"],
    ];
    this.shadowRoot.innerHTML = `<style>
      .form{display:flex;flex-direction:column;gap:10px;padding:8px 0;color:var(--primary-text-color);font-size:14px}
      .row{display:flex;justify-content:space-between;align-items:center;gap:12px}
      .field{display:flex;flex-direction:column;gap:4px}
      label{font-weight:500}
      input[type=text],select{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font:inherit}
      input[type=checkbox]{width:18px;height:18px;accent-color:var(--primary-color);cursor:pointer}
      .sep{height:1px;background:var(--divider-color);margin:4px 0}
    </style>
    <div class="form">
      <div class="field">
        <label>${T("Style d'affichage")}</label>
        <select id="layout">
          <option value="card" ${c.layout === "card" ? "selected" : ""}>${T("Carte complète")}</option>
          <option value="badge" ${c.layout === "badge" ? "selected" : ""}>${T("Badge centré (vertical)")}</option>
          <option value="compact" ${c.layout === "compact" ? "selected" : ""}>${T("Compact (1 ligne)")}</option>
        </select>
      </div>
      <div class="field">
        <label>${T("Taille de l'icône / emblème")}</label>
        <select id="icon_size">
          <option value="auto" ${(c.icon_size || "auto") === "auto" ? "selected" : ""}>${T("Automatique (s'adapte à la taille de la carte)")}</option>
          <option value="small" ${c.icon_size === "small" ? "selected" : ""}>${T("Petite (36 px)")}</option>
          <option value="medium" ${c.icon_size === "medium" ? "selected" : ""}>${T("Moyenne (56 px)")}</option>
          <option value="large" ${c.icon_size === "large" ? "selected" : ""}>${T("Grande (80 px)")}</option>
          <option value="xl" ${c.icon_size === "xl" ? "selected" : ""}>${T("Très grande (112 px)")}</option>
        </select>
      </div>
      <div class="field">
        <label>${T("Titre personnalisé (optionnel)")}</label>
        <input id="title" type="text" placeholder="TigerSquad" value="${esc(c.title || "")}">
      </div>
      <div class="sep"></div>
      ${checks.map(([k, lbl]) => {
        const checked = k === "show_since" ? Boolean(c[k]) : c[k] !== false;
        return `<div class="row"><label for="${k}">${T(lbl)}</label><input id="${k}" type="checkbox" ${checked ? "checked" : ""}></div>`;
      }).join("")}
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    $("layout").addEventListener("change", e => this._emit({ layout: e.target.value }));
    $("icon_size").addEventListener("change", e => this._emit({ icon_size: e.target.value }));
    $("title").addEventListener("change", e => this._emit({ title: e.target.value }));
    for (const [k] of checks) {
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
  description: tr(undefined, "Badge officiel TigerSquad entièrement personnalisable (icône seule, pseudo, XP…)"),
});
