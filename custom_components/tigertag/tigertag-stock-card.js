import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b15";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b15";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
// Widget Achats & Stock TigerTag (lecture seule) : KPIs valeur/stock, onglets À racheter, Panier, Listes et Balances TigerScale + éditeur visuel.
const DEFAULT_TITLE = "Achats & Stock";
const SAFE_URL = u => typeof u === "string" && /^https?:\/\//i.test(u.trim()) ? u.trim() : null;

class TigerTagStockCard extends HTMLElement {
  setConfig(config) {
    this._config = {
      layout: "tabs",       // "tabs" | "full" | "compact"
      show_value: true,
      show_reorder: true,
      show_cart: true,
      show_lists: true,
      show_scales: true,
      show_background: true,
      ...(config || {}),
    };
    this._tab = null;
    this._hash = null;
    if (this._hass) this._update();
  }

  getCardSize() { return this._config?.layout === "compact" ? 2 : 5; }
  getGridOptions() {
    const l = this._config?.layout || "tabs";
    if (l === "compact") return { rows: 2, columns: 12, min_rows: 1, min_columns: 6 };
    if (l === "full") return { rows: 6, columns: 12, min_rows: 3, min_columns: 6 };
    return { rows: 5, columns: 12, min_rows: 3, min_columns: 6 };
  }
  static getStubConfig() {
    return {
      layout: "tabs",
      show_value: true,
      show_reorder: true,
      show_cart: true,
      show_lists: true,
      show_scales: true,
      show_background: true,
    };
  }
  static getConfigElement() { return document.createElement("tigertag-stock-card-editor"); }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _spoolLookups() {
    const map = new Map();
    for (const [id, st] of Object.entries(this._hass?.states || {})) {
      if (!id.startsWith("sensor.tigertag_")) continue;
      const a = st.attributes || {};
      if (!a.uid || !a.color_hex) continue;
      const key = [a.brand, a.material, a.color_name || a.product_name].filter(Boolean).join(" ").toLowerCase();
      if (key && !map.has(key)) map.set(key, { color: a.color_hex, img: SAFE_URL(a.img_url) });
    }
    return map;
  }

  _update() {
    const c = this._config || TigerTagStockCard.getStubConfig();
    const keys = [
      "sensor.tigertag_statistiques",
      "sensor.tigertag_valeur_stock",
      "sensor.tigertag_a_racheter",
      "sensor.tigertag_panier",
      "sensor.tigertag_listes",
      "sensor.tigertag_balances",
    ];
    const states = Object.fromEntries(keys.map(k => [k, this._hass?.states[k]]));
    const lookups = this._spoolLookups();
    const hash = JSON.stringify([c, ttLang(this._hass), this._tab, [...lookups], keys.map(k => [states[k]?.state, states[k]?.attributes?.products, states[k]?.attributes?.lists, states[k]?.attributes?.scales, states[k]?.attributes?.materials_priced, states[k]?.attributes?.materials_unpriced, states[k]?.attributes?.count_unique, states[k]?.attributes?.total_weight_kg])]);
    if (this.shadowRoot && hash === this._hash) return;
    this._hash = hash;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = this._render(c, states, lookups);
    this.shadowRoot.querySelectorAll("[data-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        this._tab = btn.dataset.tab;
        this._hash = null;
        this._update();
      });
    });
  }

  _render(c, s, lookups) {
    const T = (txt, v) => tr(this._hass, txt, v);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const ok = e => e && !["unavailable", "unknown"].includes(e.state);
    const lang = ttLang(this._hass) || undefined;
    const layout = ["tabs", "full", "compact"].includes(c.layout) ? c.layout : "tabs";
    const showBg = c.show_background !== false;

    const cardBg = showBg
      ? `background:linear-gradient(155deg,color-mix(in srgb,#1f9d77 9%,var(--card-background-color)),var(--card-background-color) 42%);border:1px solid color-mix(in srgb,#1f9d77 22%,var(--divider-color))`
      : `background:var(--card-background-color)`;

    const css = `<style>
      :host{display:block;height:100%}
      ha-card{display:flex;flex-direction:column;gap:12px;height:100%;box-sizing:border-box;padding:16px;border-radius:14px;color:var(--primary-text-color);overflow:auto;${cardBg}}
      .top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      h2{margin:0;font-size:17px;font-weight:700;display:flex;align-items:center;gap:8px}
      .top-pill{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--secondary-background-color);border:1px solid var(--divider-color);color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
      .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}
      .kpi{position:relative;padding:10px 12px;border-radius:12px;background:var(--secondary-background-color);border:1px solid var(--divider-color);display:flex;flex-direction:column;gap:3px;transition:transform .15s ease,border-color .15s ease}
      .kpi.btn{cursor:pointer;text-align:left;font:inherit;color:inherit}
      .kpi.btn:hover{transform:translateY(-1px);border-color:color-mix(in srgb,var(--primary-color) 45%,var(--divider-color))}
      .kpi.hero{background:linear-gradient(135deg,rgba(31,157,119,.18),rgba(232,185,49,.07));border-color:color-mix(in srgb,#1f9d77 40%,var(--divider-color))}
      .kpi.warn{background:linear-gradient(135deg,rgba(245,158,11,.16),rgba(245,158,11,.03));border-color:color-mix(in srgb,#f59e0b 45%,var(--divider-color))}
      .kpi.active{box-shadow:0 0 0 2px var(--primary-color)}
      .kpi-lbl{font-size:11px;text-transform:uppercase;letter-spacing:.04em;font-weight:700;color:var(--secondary-text-color);display:flex;justify-content:space-between;align-items:center;gap:4px}
      .kpi-val{font-size:20px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums}
      .kpi.hero .kpi-val{color:#1f9d77}
      .kpi.warn .kpi-val{color:#d97706}
      .kpi-sub{font-size:11px;color:var(--secondary-text-color);line-height:1.2}
      .mini-bar{height:4px;border-radius:999px;background:color-mix(in srgb,var(--divider-color) 70%,transparent);overflow:hidden;margin-top:3px}
      .mini-bar > span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#1f9d77,#e8b931)}
      .tabs{display:flex;gap:6px;flex-wrap:wrap}
      .tbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--primary-text-color);border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;transition:all .15s ease;font-family:inherit}
      .tbtn:hover{border-color:var(--primary-color)}
      .tbtn.active{background:var(--primary-color);border-color:var(--primary-color);color:var(--text-primary-color,#fff)}
      .tbtn .cnt{font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(128,128,128,.2);font-variant-numeric:tabular-nums}
      .tbtn.active .cnt{background:rgba(255,255,255,.24)}
      h3{margin:4px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--secondary-text-color);display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--divider-color);padding-bottom:4px}
      .items{display:flex;flex-direction:column;gap:6px}
      .item{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:11px;background:var(--secondary-background-color);border:1px solid var(--divider-color);transition:transform .12s ease}
      .item:hover{transform:translateY(-1px)}
      .sw{width:28px;height:28px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:13px;background:var(--card-background-color);border:2px solid var(--divider-color);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
      .sw img{width:100%;height:100%;object-fit:cover}
      .info{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px}
      .name{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .sub{font-size:11.5px;color:var(--secondary-text-color);display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-variant-numeric:tabular-nums}
      .gauge{width:76px;height:5px;border-radius:999px;background:color-mix(in srgb,var(--divider-color) 85%,transparent);overflow:hidden;display:inline-block;vertical-align:middle}
      .gauge > i{display:block;height:100%;border-radius:999px;background:#f59e0b}
      .pill{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--card-background-color);border:1px solid var(--divider-color);white-space:nowrap;font-variant-numeric:tabular-nums}
      .pill.warn{background:rgba(245,158,11,.15);border-color:rgba(245,158,11,.45);color:#d97706}
      .pill.ok{background:rgba(31,157,119,.14);border-color:rgba(31,157,119,.4);color:#1f9d77}
      a.buy{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;background:var(--primary-color);color:var(--text-primary-color,#fff);text-decoration:none;font-size:12px;font-weight:600;white-space:nowrap;transition:opacity .15s}
      a.buy:hover{opacity:.88}
      details{border:1px solid var(--divider-color);border-radius:11px;padding:8px 11px;background:var(--secondary-background-color)}
      details+details{margin-top:6px}
      summary{cursor:pointer;font-size:13px;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:8px;list-style:none}
      summary::-webkit-details-marker{display:none}
      .sum-left{display:flex;align-items:center;gap:8px;min-width:0}
      .sum-ico{width:26px;height:26px;border-radius:8px;background:var(--card-background-color);border:1px solid var(--divider-color);display:inline-flex;align-items:center;justify-content:center;font-size:14px;flex:none}
      details .items{margin-top:8px}
      details .item{background:var(--card-background-color);padding:6px 9px}
      .scales-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px}
      .scale-card{padding:11px 12px;border-radius:12px;background:var(--secondary-background-color);border:1px solid var(--divider-color);display:flex;flex-direction:column;gap:8px}
      .scale-card.on{border-color:color-mix(in srgb,#1f9d77 45%,var(--divider-color))}
      .scale-head{display:flex;justify-content:space-between;align-items:center;gap:6px}
      .scale-name{font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px}
      .dot{width:8px;height:8px;border-radius:50%;flex:none;background:#9ca3af}
      .dot.on{background:#1f9d77;box-shadow:0 0 0 3px rgba(31,157,119,.24)}
      .bat-row{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}
      .bat-bar{flex:1;height:6px;border-radius:999px;background:var(--card-background-color);border:1px solid var(--divider-color);overflow:hidden}
      .bat-bar > i{display:block;height:100%;border-radius:999px}
      .fw{font-size:11px;color:var(--secondary-text-color)}
      .empty{font-size:13px;color:var(--secondary-text-color);text-align:center;padding:14px 8px}
    </style>`;

    const stat = s["sensor.tigertag_statistiques"];
    const val = s["sensor.tigertag_valeur_stock"];
    const reo = s["sensor.tigertag_a_racheter"];
    const crt = s["sensor.tigertag_panier"];
    const lst = s["sensor.tigertag_listes"];
    const scl = s["sensor.tigertag_balances"];

    if (!val && !reo && !crt && !lst && !scl) {
      return `${css}<ha-card><div class="empty">${T("Capteurs TigerTag indisponibles.")}</div></ha-card>`;
    }

    const swatch = (name, fallback) => {
      const hit = lookups.get(String(name || "").toLowerCase());
      if (hit?.img) return `<span class="sw" style="border-color:${esc(hit.color)}"><img src="${esc(hit.img)}" alt="" loading="lazy" onerror="this.remove()"></span>`;
      if (hit?.color) return `<span class="sw" style="background:${esc(hit.color)};border-color:color-mix(in srgb,${esc(hit.color)} 65%,var(--divider-color))"></span>`;
      return `<span class="sw">${fallback}</span>`;
    };

    const reoItems = ok(reo) ? (reo.attributes?.products || []) : [];
    const crtItems = ok(crt) ? (crt.attributes?.products || []) : [];
    const lstItems = ok(lst) ? (lst.attributes?.lists || []) : [];
    const sclItems = ok(scl) ? (scl.attributes?.scales || []) : [];
    const sclOnline = ok(scl) ? Number(scl.state || 0) : 0;

    // Sections activées
    const availTabs = [];
    if (c.show_reorder !== false && ok(reo)) availTabs.push({ id: "reorder", icon: "⚠️", label: T("À racheter"), count: Number(reo.state || 0) });
    if (c.show_cart !== false && ok(crt)) availTabs.push({ id: "cart", icon: "🛒", label: T("Panier"), count: crtItems.length });
    if (c.show_lists !== false && ok(lst)) availTabs.push({ id: "lists", icon: "📋", label: T("Listes"), count: lstItems.length });
    if (c.show_scales !== false && ok(scl)) availTabs.push({ id: "scales", icon: "⚖️", label: T("Balances TigerScale"), count: `${sclOnline}/${sclItems.length}` });

    const defaultTab = availTabs.find(t => Number(String(t.count).split("/")[0]) > 0)?.id || availTabs[0]?.id || null;
    const activeTab = availTabs.some(t => t.id === this._tab) ? this._tab : defaultTab;

    // En-tête
    const title = !c.title || c.title === DEFAULT_TITLE ? T(DEFAULT_TITLE) : c.title;
    const stockSummary = ok(stat) && stat.attributes?.count_unique != null
      ? `<span class="top-pill">${esc(T("{n} bobine(s) · {kg} kg", { n: stat.attributes.count_unique, kg: Number(stat.attributes.total_weight_kg || 0).toLocaleString(lang, { maximumFractionDigits: 1 }) }))}</span>`
      : "";

    // Bandeau KPI
    const kpis = [];
    if (c.show_value !== false && ok(val)) {
      const a = val.attributes || {};
      const cur = a.unit_of_measurement || "EUR";
      const num = Number(val.state);
      const formatted = Number.isFinite(num)
        ? `${num.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${esc(cur)}`
        : `${esc(val.state)} ${esc(cur)}`;
      const p = Number(a.materials_priced || 0), u = Number(a.materials_unpriced || 0), tot = p + u;
      const pct = tot > 0 ? Math.round((p / tot) * 100) : 0;
      kpis.push(`<div class="kpi hero">
        <span class="kpi-lbl"><span>💰 ${T("Valeur du stock (HT)")}</span></span>
        <span class="kpi-val">${formatted}</span>
        ${tot > 0 ? `<div class="mini-bar" title="${pct}%"><span style="width:${pct}%"></span></div><span class="kpi-sub">${esc(T("{p} chiffré(s) · {u} sans prix", { p, u }))}</span>` : ""}
      </div>`);
    }
    const kpiTab = (id, ico, lbl, big, sub, warnCls = "") => {
      const active = layout === "tabs" && activeTab === id ? " active" : "";
      const tag = layout === "tabs" ? "button" : "div";
      const extra = layout === "tabs" ? ` type="button" data-tab="${id}"` : "";
      return `<${tag} class="kpi${layout === "tabs" ? " btn" : ""}${warnCls}${active}"${extra}>
        <span class="kpi-lbl"><span>${ico} ${lbl}</span></span>
        <span class="kpi-val">${big}</span>
        ${sub ? `<span class="kpi-sub">${sub}</span>` : ""}
      </${tag}>`;
    };
    if (c.show_reorder !== false && ok(reo)) {
      const n = Number(reo.state || 0);
      kpis.push(kpiTab("reorder", "⚠️", T("À racheter"), esc(n), n ? esc(T("{n} réf.", { n: reoItems.length })) : T("Stock OK"), n > 0 ? " warn" : ""));
    }
    if (c.show_cart !== false && ok(crt)) {
      kpis.push(kpiTab("cart", "🛒", T("Panier"), esc(crtItems.length), crtItems.length ? esc(T("{n} réf.", { n: crtItems.length })) : T("Panier vide.")));
    }
    if (c.show_scales !== false && ok(scl)) {
      kpis.push(kpiTab("scales", "⚖️", T("Balances TigerScale"), `${esc(sclOnline)} / ${sclItems.length}`, sclOnline > 0 ? T("En ligne") : T("Hors ligne")));
    }

    // Rendu des sections
    const renderReorder = () => reoItems.length
      ? `<div class="items">${reoItems.map(p => {
          const ratio = p.min > 0 ? Math.min(100, Math.round(((p.in_stock || 0) / p.min) * 100)) : 0;
          return `<div class="item">
            ${swatch(p.name, "🧵")}
            <div class="info">
              <div class="name" title="${esc(p.name)}">${esc(p.name)}</div>
              <div class="sub">
                <span class="gauge"><i style="width:${ratio}%"></i></span>
                <span>${esc(p.in_stock ?? 0)} / ${esc(p.min ?? 0)}</span>
                ${p.on_order ? `<span class="pill ok">+${esc(T("{n} en commande", { n: p.on_order }))}</span>` : ""}
              </div>
            </div>
            <span class="pill warn">-${esc(p.missing)}</span>
          </div>`;
        }).join("")}</div>`
      : `<div class="empty">${T("Aucune bobine sous le stock minimum.")}</div>`;

    const renderCart = () => crtItems.length
      ? `<div class="items">${crtItems.map(p => {
          const url = SAFE_URL(p.url);
          return `<div class="item">
            ${swatch(p.name, "🛒")}
            <div class="info">
              <div class="name" title="${esc(p.name)}">${esc(p.name)}</div>
              <div class="sub">
                ${p.qty ? `<span class="pill">×${esc(p.qty)}</span>` : ""}
                ${p.on_order ? `<span class="pill ok">${esc(T("{n} en commande", { n: p.on_order }))}</span>` : ""}
              </div>
            </div>
            ${url ? `<a class="buy" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${T("Acheter ↗")}</a>` : ""}
          </div>`;
        }).join("")}</div>`
      : `<div class="empty">${T("Panier vide.")}</div>`;

    const renderLists = () => lstItems.length
      ? lstItems.map((l, idx) => `<details${idx === 0 ? " open" : ""}>
          <summary>
            <span class="sum-left"><span class="sum-ico">${esc(l.emoji || "📋")}</span><span class="name">${esc(l.name || T("Liste"))}</span></span>
            <span class="pill">${(l.items || []).length}</span>
          </summary>
          ${(l.items || []).length
            ? `<div class="items">${l.items.map(it => `<div class="item">
                ${swatch(it.name, "🧵")}
                <div class="info"><div class="name" title="${esc(it.name)}">${esc(it.name)}</div></div>
                <span class="pill">×${esc(it.qty ?? 1)}</span>
              </div>`).join("")}</div>`
            : `<div class="empty">${T("Liste vide.")}</div>`}
        </details>`).join("")
      : `<div class="empty">${T("Aucune liste.")}</div>`;

    const renderScales = () => sclItems.length
      ? `<div class="scales-grid">${sclItems.map(b => {
          const bat = b.battery != null ? Math.max(0, Math.min(100, Number(b.battery))) : null;
          const batCol = bat == null ? "#9ca3af" : bat <= 20 ? "#ef4444" : bat <= 45 ? "#f59e0b" : "#1f9d77";
          return `<div class="scale-card${b.online ? " on" : ""}">
            <div class="scale-head">
              <span class="scale-name" title="${esc(b.name || "TigerScale")}"><span class="dot${b.online ? " on" : ""}"></span>${esc(b.name || "TigerScale")}</span>
              <span class="pill${b.online ? " ok" : ""}">${b.online ? T("En ligne") : T("Hors ligne")}</span>
            </div>
            ${bat != null ? `<div class="bat-row"><span>🔋</span><span class="bat-bar"><i style="width:${bat}%;background:${batCol}"></i></span><span>${bat}%</span></div>` : ""}
            ${b.firmware ? `<div class="fw">Firmware v${esc(b.firmware)}</div>` : ""}
          </div>`;
        }).join("")}</div>`
      : `<div class="empty">${T("Aucune balance enregistrée.")}</div>`;

    const renderers = { reorder: renderReorder, cart: renderCart, lists: renderLists, scales: renderScales };

    let contentHtml = "";
    if (layout === "tabs" && availTabs.length) {
      const tabsHtml = availTabs.length > 1
        ? `<div class="tabs">${availTabs.map(t =>
            `<button type="button" class="tbtn${t.id === activeTab ? " active" : ""}" data-tab="${t.id}">${t.icon} ${esc(t.label)} <span class="cnt">${esc(t.count)}</span></button>`
          ).join("")}</div>`
        : "";
      contentHtml = `${tabsHtml}<div>${renderers[activeTab]?.() || ""}</div>`;
    } else if (layout === "full") {
      contentHtml = availTabs.map(t =>
        `<section><h3><span>${t.icon} ${esc(t.label)}</span><span>${esc(t.count)}</span></h3>${renderers[t.id]()}</section>`
      ).join("");
    }

    return `${css}<ha-card>
      <div class="top"><h2>📦 ${esc(title)}</h2>${stockSummary}</div>
      ${kpis.length ? `<div class="kpis">${kpis.join("")}</div>` : ""}
      ${contentHtml}
    </ha-card>`;
  }
}

class TigerTagStockCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...TigerTagStockCard.getStubConfig(), ...(config || {}) };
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
    const rows = [
      ["show_value", T("Afficher la valeur du stock")],
      ["show_reorder", T("Afficher les bobines à racheter")],
      ["show_cart", T("Afficher le panier")],
      ["show_lists", T("Afficher les listes")],
      ["show_scales", T("Afficher les balances TigerScale")],
      ["show_background", T("Afficher le fond et la bordure colorée")],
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
          <option value="tabs" ${(c.layout || "tabs") === "tabs" ? "selected" : ""}>${T("Vue par onglets")}</option>
          <option value="full" ${c.layout === "full" ? "selected" : ""}>${T("Tout afficher")}</option>
          <option value="compact" ${c.layout === "compact" ? "selected" : ""}>${T("Compact (KPIs uniquement)")}</option>
        </select>
      </div>
      <div class="field">
        <label>${T("Titre de la carte")}</label>
        <input id="title" type="text" value="${esc(!c.title || c.title === DEFAULT_TITLE ? T(DEFAULT_TITLE) : c.title)}">
      </div>
      <div class="sep"></div>
      ${rows.map(([k, lbl]) => `<div class="row"><label for="${k}">${lbl}</label><input id="${k}" type="checkbox" ${c[k] !== false ? "checked" : ""}></div>`).join("")}
    </div>`;
    const $ = id => this.shadowRoot.getElementById(id);
    $("layout").addEventListener("change", e => this._emit({ layout: e.target.value }));
    $("title").addEventListener("change", e => this._emit({ title: e.target.value }));
    for (const [k] of rows) {
      $(k).addEventListener("change", e => this._emit({ [k]: e.target.checked }));
    }
  }
}

if (!customElements.get("tigertag-stock-card-editor")) {
  customElements.define("tigertag-stock-card-editor", TigerTagStockCardEditor);
}
if (!customElements.get("tigertag-stock-card")) {
  customElements.define("tigertag-stock-card", TigerTagStockCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "tigertag-stock-card",
  name: tr(undefined, "TigerTag Achats & Stock"),
  description: tr(undefined, "Valeur du stock, réapprovisionnement, panier, listes et balances TigerScale"),
});
