import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b12-2";
import DICT from "/tigertag_static/i18n/small.js?v=3.10.0b12-2";
const tr = (hass, s, vars) => ttTranslate(DICT, hass, s, vars);
/**
 * TigerTag — panneau « Appareils mobiles » (v2)
 *
 * Appaire l'app Android TigerHome NFC sans jamais exposer de token Home Assistant :
 * HA génère un code à usage unique (10 min) affiché en QR ; l'app l'échange
 * contre un jeton d'appareil limité à l'API TigerTag et révocable ici.
 *
 * configuration.yaml :
 *   panel_custom:
 *     - name: tigertag-qr-panel
 *       sidebar_title: TigerHome NFC
 *       sidebar_icon: mdi:cellphone-nfc
 *       url_path: tigertag-qr
 *       module_url: /local/tigertag-qr-panel.js
 *       require_admin: true
 */
const PANEL_CSS = `
:host {
  display: block; min-height: 100%;
  background: var(--primary-background-color);
  --tt-green: #1D9E75; --tt-red: #E24B4A;
  --ease-out: cubic-bezier(.16, 1, .3, 1);
  font-family: var(--primary-font-family, system-ui, sans-serif);
  color: var(--primary-text-color);
}
* { box-sizing: border-box; }
.page { max-width: 560px; margin: 0 auto; padding: 32px 20px 48px; }
.hero { display: flex; gap: 16px; align-items: center; margin-bottom: 24px; animation: rise .5s var(--ease-out) both; }
.hero-ico {
  width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; flex-shrink: 0;
  background: linear-gradient(135deg, color-mix(in srgb, var(--tt-green) 30%, transparent), color-mix(in srgb, var(--tt-green) 8%, transparent));
  color: var(--tt-green);
}
h1 { font-size: 22px; font-weight: 600; margin: 0 0 4px; letter-spacing: -.01em; }
.sub { font-size: 13px; line-height: 1.55; color: var(--secondary-text-color); margin: 0; }
.card {
  background: var(--card-background-color); border-radius: 18px; padding: 20px;
  box-shadow: var(--ha-card-box-shadow, 0 2px 10px rgba(0,0,0,.08)); margin-bottom: 16px;
  animation: rise .5s var(--ease-out) both;
}
.card:nth-of-type(2) { animation-delay: 60ms; }
.card:nth-of-type(3) { animation-delay: 120ms; }
.label { font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--secondary-text-color); margin-bottom: 12px; }
.row { display: flex; gap: 10px; }
input {
  flex: 1; height: 44px; padding: 0 14px; border-radius: 12px; font-size: 14px;
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); outline: none; transition: border-color .15s, box-shadow .2s;
}
input:focus { border-color: var(--tt-green); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tt-green) 25%, transparent); }
button.primary {
  height: 44px; padding: 0 18px; border-radius: 12px; border: none; cursor: pointer;
  background: var(--tt-green); color: #fff; font-size: 14px; font-weight: 600;
  transition: transform .12s, opacity .15s, box-shadow .2s;
  box-shadow: 0 6px 16px -8px color-mix(in srgb, var(--tt-green) 80%, transparent);
}
button.primary:hover { opacity: .92; }
button.primary:active { transform: scale(.96); }
button.primary:disabled { opacity: .5; cursor: wait; }
button:focus-visible { outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--tt-green) 35%, transparent); }
.note { font-size: 12px; line-height: 1.6; color: var(--secondary-text-color); margin: 12px 0 0; }
.warn { font-size: 12px; line-height: 1.5; color: #c2410c; background: rgba(249,115,22,.1); border-radius: 10px; padding: 10px 12px; margin-top: 12px; }
.result { display: flex; flex-direction: column; align-items: center; gap: 14px; animation: pop .45s var(--ease-out) both; }
.qr { width: min(300px, 78vw); background: #fff; padding: 16px; border-radius: 16px; box-shadow: 0 18px 40px -20px rgba(0,0,0,.45); transition: filter .4s, opacity .4s; }
.qr svg { display: block; width: 100%; height: auto; }
.qr.expired { filter: blur(6px) grayscale(1); opacity: .4; }
.code { font: 12px/1.4 ui-monospace, monospace; color: var(--secondary-text-color); background: var(--secondary-background-color);
  border: 1px dashed var(--divider-color); border-radius: 10px; padding: 8px 12px; cursor: pointer; word-break: break-all; max-width: 100%; }
.code[data-copied]::after { content: "  ✓ " attr(data-copied); color: var(--tt-green); }
.timer { font-size: 13px; font-variant-numeric: tabular-nums; color: var(--secondary-text-color); }
ol { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.9; align-self: stretch; }
.dev { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--divider-color); animation: rise .35s var(--ease-out) both; transition: opacity .25s, transform .25s; }
.dev:last-child { border-bottom: none; }
.dev.leave { opacity: 0; transform: translateX(20px); }
.dev-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; background: color-mix(in srgb, var(--tt-green) 14%, transparent); color: var(--tt-green); flex-shrink: 0; }
.dev-txt { flex: 1; min-width: 0; }
.dev-name { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dev-meta { font-size: 12px; color: var(--secondary-text-color); }
.revoke { height: 34px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--divider-color); background: transparent; color: var(--secondary-text-color); cursor: pointer; font-size: 12px; transition: all .15s; }
.revoke:hover, .revoke.confirm { border-color: var(--tt-red); color: var(--tt-red); }
.revoke.confirm { background: color-mix(in srgb, var(--tt-red) 10%, transparent); }
.empty { font-size: 13px; color: var(--secondary-text-color); }
@keyframes rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes pop  { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
`;

const PHONE_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="11" y1="18" x2="13" y2="18" stroke-linecap="round"/></svg>`;

class TigerTagQrPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._timer = null;
  }

  set hass(hass) {
    this._hass = hass;
    const lang = ttLang(hass);
    if (lang !== this._lang) {
      this._lang = lang;
      clearInterval(this._timer);
      this._render();
    }
  }

  _t(s, vars) { return tr(this._hass, s, vars); }

  disconnectedCallback() { clearInterval(this._timer); }

  _render() {
    const admin = !!this._hass?.user?.is_admin;
    this.shadowRoot.innerHTML = `
      <style>${PANEL_CSS}</style>
      <div class="page">
        <div class="hero">
          <div class="hero-ico"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M9.5 9.5a3.5 3.5 0 0 1 5 0M8 7.5a6 6 0 0 1 8 0" stroke-linecap="round"/></svg></div>
          <div>
            <h1>TigerHome NFC</h1>
            <p class="sub">${this._t("Appaire ton téléphone Android pour scanner les bobines et mettre à jour leur poids. Aucun token Home Assistant ne quitte ce serveur.")}</p>
          </div>
        </div>
        ${admin ? `
        <div class="card">
          <div class="label">${this._t("Nouvel appareil")}</div>
          <div class="row">
            <input id="name" maxlength="48" placeholder="${this._t("Nom du téléphone")}" autocomplete="off"/>
            <button class="primary" id="gen">${this._t("Générer le QR")}</button>
          </div>
          <p class="note">${this._t("Le QR contient un code <strong>à usage unique valable 10 minutes</strong>. Le téléphone reçoit un accès limité à TigerTag (inventaire, scan, poids), révocable à tout moment.")}</p>
          <div class="warn" id="warn" hidden></div>
          <div id="result"></div>
        </div>
        <div class="card">
          <div class="label">${this._t("Appareils appairés")}</div>
          <div id="devices"><div class="empty">${this._t("Chargement…")}</div></div>
        </div>` : `
        <div class="card"><p class="note">${this._t("Seul un administrateur Home Assistant peut appairer un téléphone.")}</p></div>`}
      </div>`;
    if (!admin) return;
    const btn = this.shadowRoot.getElementById("gen");
    const name = this.shadowRoot.getElementById("name");
    btn.addEventListener("click", () => this._generate(name.value.trim(), btn));
    name.addEventListener("keydown", e => { if (e.key === "Enter") btn.click(); });
    this._loadDevices();
  }

  async _generate(name, btn) {
    btn.disabled = true;
    try {
      const r = await this._hass.callWS({ type: "tigertag/mobile/pair_start", name });
      const issues = [];
      if (!r.local && !r.remote) issues.push(this._t("Aucune URL Home Assistant n'est définie (Paramètres → Système → Réseau)."));
      if (r.remote && !r.remote.startsWith("https://")) issues.push(this._t("L'URL distante n'est pas en HTTPS : l'app l'ignorera hors du réseau local."));
      const warn = this.shadowRoot.getElementById("warn");
      warn.textContent = issues.join(" ");
      warn.hidden = !issues.length;

      const { default: qrcode } = await import("/tigertag_static/qrcode.mjs");
      const qr = qrcode(0, "M");
      qr.addData(JSON.stringify({ v: 2, t: "tigertag-pair", code: r.code, local: r.local, remote: r.remote, home: r.home }));
      qr.make();

      const result = this.shadowRoot.getElementById("result");
      result.innerHTML = `
        <div class="result" style="margin-top:18px">
          <div class="qr" id="qr" role="img" aria-label="${this._t("QR code d'appairage")}">${qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true })}</div>
          <div class="timer" id="timer"></div>
          <button class="code" id="code" type="button" title="${this._t("Copier le code (saisie manuelle dans l'app)")}"></button>
          <ol>
            <li>${this._t("Ouvre <strong>TigerHome NFC</strong> sur le téléphone")}</li>
            <li>${this._t("Touche <strong>Scanner le QR d'appairage</strong>")}</li>
            <li>${this._t("Vise ce code — le téléphone apparaît ci-dessous")}</li>
          </ol>
        </div>`;
      const codeBtn = this.shadowRoot.getElementById("code");
      codeBtn.textContent = r.code;
      codeBtn.onclick = () => navigator.clipboard?.writeText(r.code).then(() => { codeBtn.dataset.copied = this._t("copié"); });
      const timer = this.shadowRoot.getElementById("timer");
      const box = this.shadowRoot.getElementById("qr");
      clearInterval(this._timer);
      const tick = () => {
        const left = Math.max(0, r.expires - Math.floor(Date.now() / 1000));
        if (!left) {
          clearInterval(this._timer);
          box.classList.add("expired");
          timer.textContent = this._t("Code expiré — génère un nouveau QR");
          return;
        }
        timer.textContent = this._t("Expire dans {time}", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` });
        if (left % 5 === 0) this._loadDevices();
      };
      tick();
      this._timer = setInterval(tick, 1000);
    } catch (e) {
      const warn = this.shadowRoot.getElementById("warn");
      warn.textContent = this._t("Erreur : {error}", { error: e?.message || e });
      warn.hidden = false;
    } finally {
      btn.disabled = false;
    }
  }

  async _loadDevices() {
    const host = this.shadowRoot.getElementById("devices");
    if (!host) return;
    let devices;
    try {
      devices = (await this._hass.callWS({ type: "tigertag/mobile/devices" })).devices || [];
    } catch (e) {
      host.innerHTML = `<div class="empty">${this._t("Liste indisponible")}</div>`;
      return;
    }
    const sig = JSON.stringify(devices);
    if (host.dataset.sig === sig) return;
    host.dataset.sig = sig;
    if (!devices.length) { host.innerHTML = `<div class="empty">${this._t("Aucun téléphone appairé")}</div>`; return; }
    host.replaceChildren(...devices.map(d => {
      const row = document.createElement("div");
      row.className = "dev";
      row.innerHTML = `<div class="dev-ico">${PHONE_SVG}</div>
        <div class="dev-txt"><div class="dev-name"></div><div class="dev-meta"></div></div>
        <button class="revoke" type="button">${this._t("Révoquer")}</button>`;
      row.querySelector(".dev-name").textContent = d.name || this._t("Téléphone");
      row.querySelector(".dev-meta").textContent = d.last_seen
        ? this._t("Vu le {date}", { date: new Date(d.last_seen).toLocaleString(this._hass.locale?.language || this._hass.language) })
        : this._t("Jamais connecté");
      const btn = row.querySelector(".revoke");
      btn.addEventListener("click", async () => {
        if (!btn.classList.contains("confirm")) {
          btn.classList.add("confirm");
          btn.textContent = this._t("Confirmer ?");
          setTimeout(() => { btn.classList.remove("confirm"); btn.textContent = this._t("Révoquer"); }, 3500);
          return;
        }
        btn.disabled = true;
        await this._hass.callWS({ type: "tigertag/mobile/revoke", device_id: d.id });
        row.classList.add("leave");
        setTimeout(() => { host.dataset.sig = ""; this._loadDevices(); }, 260);
      });
      return row;
    }));
  }
}

customElements.define("tigertag-qr-panel", TigerTagQrPanel);
