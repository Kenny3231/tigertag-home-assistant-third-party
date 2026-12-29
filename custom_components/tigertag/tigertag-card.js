/**
 * TigerTag Card v5.0
 * - v5 : appairage mobile sécurisé (plus de token HA), transitions, toasts d'erreur
 * - Logo "link" SVG inline pour Twin Tag
 * - Bouton refresh
 * - Tare masterspool modifiable par bobine
 * - Lieux de stockage dynamiques (depuis config_flow)
 * - Détection automatique des imprimantes Bambu Lab et leurs trays
 * - Envoi via bambu_lab.set_filament (plus de MQTT manuel)
 * - Zéro scintillement (DOM persistant)
 */
import { ttLang, ttTranslate } from "/tigertag_static/i18n/i18n.js?v=3.10.0b14";
import DICT from "/tigertag_static/i18n/card.js?v=3.10.0b14";

const STUDIO_PROFILES_DIR = "%APPDATA%\\BambuStudio\\user";
const VERSION = "5.0.0";

// SVG "link / chaîne" inspiré de Flaticon #455691
const LINK_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const CSS = `
:host {
  display: block;
  --tt-green: #1D9E75;
  --tt-red:   #E24B4A;
  --tt-blue:  #185FA5;
  --tt-cyan:  #06B6D4;
  --tt-panel-w: 340px;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
.tt { background: var(--lovelace-background, var(--primary-background-color)); }

/* Toolbar */
.tt-toolbar {
  display: flex; gap: 8px; padding: 12px 16px 0;
  align-items: center; flex-wrap: wrap;
}
.tt-title { font-size: 16px; font-weight: 500; color: var(--primary-text-color); flex: none; margin-right: 4px; }
.tt-search {
  flex: 1; min-width: 140px; height: 36px; padding: 0 12px; font-size: 13px;
  border-radius: 8px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color);
  outline: none; transition: border-color .15s;
}
.tt-search:focus { border-color: var(--tt-green); }
.tt-btn-refresh {
  height: 36px; width: 36px; border-radius: 8px; flex-shrink: 0;
  border: 1px solid var(--divider-color); background: var(--card-background-color);
  color: var(--secondary-text-color); cursor: pointer; display: flex;
  align-items: center; justify-content: center; transition: all .15s;
}
.tt-btn-refresh:hover { border-color: var(--tt-green); color: var(--tt-green); }
.tt-btn-refresh.spinning svg { animation: tt-spin .7s linear infinite; }
@keyframes tt-spin { to { transform: rotate(360deg); } }

/* Filtres — Spectre couleur linéaire HSL exact + zone glissable */
.tt-color-bar-wrap {
  display: flex; align-items: center; gap: 10px; padding: 8px 16px 4px; user-select: none;
}
.tt-color-bar, .tt-mono-bar {
  height: 18px; border-radius: 999px; cursor: crosshair; position: relative;
  border: 1px solid var(--divider-color); overflow: visible; touch-action: none;
}
.tt-color-bar {
  flex: 1;
  background: linear-gradient(90deg,
    hsl(0,100%,50%) 0%,
    hsl(60,100%,50%) 16.67%,
    hsl(120,100%,50%) 33.33%,
    hsl(180,100%,50%) 50%,
    hsl(240,100%,50%) 66.67%,
    hsl(300,100%,50%) 83.33%,
    hsl(360,100%,50%) 100%);
}
.tt-mono-bar {
  width: 22%; min-width: 96px;
  background: linear-gradient(90deg, #ffffff 0%, #808080 50%, #000000 100%);
}
.tt-spec-dim {
  position: absolute; inset: 0; border-radius: 999px; pointer-events: none;
  background: rgba(0,0,0,.55); opacity: 0; transition: opacity .15s;
}
.tt-color-bar.has-zone .tt-spec-dim, .tt-mono-bar.has-zone .tt-spec-dim { opacity: 1; }
.tt-spec-zone {
  position: absolute; top: -3px; bottom: -3px; border-radius: 999px;
  border: 2px solid #fff; box-shadow: 0 0 0 1.5px rgba(0,0,0,.65), 0 0 14px rgba(255,255,255,.35);
  cursor: grab; z-index: 2; background: transparent;
}
.tt-spec-zone:active { cursor: grabbing; }
.tt-spec-handle {
  position: absolute; top: 50%; width: 9px; height: 20px; border-radius: 5px;
  background: #fff; border: 1px solid rgba(0,0,0,.6); transform: translate(-50%,-50%);
  cursor: ew-resize;
}
.tt-spec-handle.l { left: 0; }
.tt-spec-handle.r { left: 100%; }
.tt-color-clear {
  font-size: 11px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--divider-color);
  background: var(--secondary-background-color); color: var(--primary-text-color); cursor: pointer; white-space: nowrap;
}
.tt-color-clear:hover { border-color: var(--tt-red); color: var(--tt-red); }

/* Badges Studio sur l'image */
.tt-top-left-badges {
  position: absolute; top: 6px; left: 6px; display: flex; gap: 4px; flex-wrap: wrap; pointer-events: none;
}
.tt-tag-refill-pill { background: rgba(16,185,129,.92); color: #fff; font-weight: 700; border-radius: 999px; padding: 2px 7px; }
.tt-tag-eco-pill { background: rgba(34,197,94,.92); color: #fff; font-weight: 700; border-radius: 999px; padding: 2px 6px; }
.tt-tag-td { background: rgba(15,23,42,.85); color: #f8fafc; font-weight: 700; border: 1px solid rgba(255,255,255,.18); }
.tt-fav-star { color: #f59e0b; font-size: 12px; line-height: 1; }
.tt-tag-plus-gold { background: linear-gradient(135deg,#f59e0b,#d97706); color: #111827; font-weight: 700; }

/* Vue Racks Studio+ (3D Escalier + Imprimantes + Drag & Drop libre) */
.tt-racks-wrap { padding: 12px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.tt-rk-kpis { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; }
.tt-rk-kpi {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 6px 12px; width: 122px; min-height: 48px;
  display: flex; flex-direction: column; justify-content: center; box-sizing: border-box;
}
.tt-rk-kpi strong { display: block; font-size: 14px; color: var(--primary-text-color); }
.tt-rk-kpi span { font-size: 9px; letter-spacing: .06em; color: var(--secondary-text-color); text-transform: uppercase; font-weight: 700; }
.tt-rk-bar { height: 4px; border-radius: 99px; background: var(--divider-color); margin-top: 4px; overflow: hidden; }
.tt-rk-bar > i { display: block; height: 100%; background: linear-gradient(90deg,#f59e0b,var(--tt-green)); }
.tt-rk-reset {
  font-size: 11px; padding: 6px 11px; border-radius: 10px;
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--secondary-text-color); cursor: pointer;
}
.tt-rk-reset:hover { border-color: var(--tt-green); color: var(--tt-green); }
.tt-rk-seg { display: inline-flex; background: var(--card-background-color); border: 1px solid var(--divider-color); border-radius: 10px; padding: 2px; gap: 2px; }
.tt-rk-seg button {
  border: none; background: transparent; color: var(--secondary-text-color); font-size: 11px; font-weight: 600;
  padding: 4px 9px; border-radius: 7px; cursor: pointer; transition: all .15s;
}
.tt-rk-seg button.active { background: var(--tt-green); color: #fff; }
.tt-rk-lock {
  font-size: 11px; font-weight: 600; padding: 6px 11px; border-radius: 10px;
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); cursor: pointer; transition: all .15s;
}
.tt-rk-lock.unlocked { background: rgba(16,185,129,.16); border-color: var(--tt-green); color: var(--tt-green); }
.tt-rk-lock.block-mode { background: rgba(239,68,68,.16); border-color: var(--tt-red); color: var(--tt-red); }
.tt-rk-actions { margin-left: auto; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

/* Menu d'options rapide vue Racks */
.tt-rk-opts-wrap { position: relative; }
.tt-rk-opts-btn {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 11px; font-weight: 600; padding: 3px 11px; border-radius: 20px;
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); cursor: pointer; transition: all .15s; white-space: nowrap;
}
.tt-rk-opts-btn:hover, .tt-rk-opts-btn.open { border-color: var(--tt-green); color: var(--tt-green); }
.tt-rk-opts-menu {
  display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 80;
  width: 280px; max-width: calc(100vw - 32px);
  background: var(--card-background-color); border: 1px solid var(--divider-color);
  border-radius: 14px; padding: 12px; box-shadow: 0 16px 40px rgba(0,0,0,.55);
  flex-direction: column; gap: 10px; color: var(--primary-text-color); box-sizing: border-box;
}
.tt-rk-opts-menu.open { display: flex; }
.tt-rk-opts-sec {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 7px;
}
.tt-rk-opts-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
}
.tt-rk-opts-title {
  font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em;
  color: var(--secondary-text-color);
}
.tt-rk-opts-pos {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px;
}
.tt-rk-opts-pos button {
  border: 1px solid var(--divider-color); background: var(--card-background-color);
  color: var(--secondary-text-color); font-size: 10.5px; font-weight: 600;
  padding: 5px 4px; border-radius: 7px; cursor: pointer; transition: all .13s;
  white-space: nowrap;
}
.tt-rk-opts-pos button:hover { border-color: var(--tt-green); color: var(--primary-text-color); }
.tt-rk-opts-pos button.active { background: var(--tt-green); border-color: var(--tt-green); color: #fff; }
.tt-rk-opts-checks {
  display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px;
}
.tt-rk-opts-checks.disabled { opacity: .4; pointer-events: none; }
.tt-rk-opts-chk {
  display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600;
  color: var(--primary-text-color); cursor: pointer; user-select: none;
}
.tt-rk-opts-chk input { width: 14px; height: 14px; accent-color: var(--tt-green); cursor: pointer; margin: 0; }
.tt-rk-opts-acts { display: flex; flex-direction: column; gap: 5px; }
.tt-rk-opts-acts button { width: 100%; text-align: left; }

.tt-rk-body { display: flex; gap: 12px; align-items: stretch; min-width: 0; }
.tt-rk-body.is-stack { flex-direction: column; }
.tt-rk-body.is-side { flex-direction: row; }

.tt-rack-canvas {
  position: relative; flex: 1 1 0; min-width: 0; min-height: 360px; overflow: auto;
  border-radius: 14px; border: 1px solid var(--divider-color);
  background: var(--secondary-background-color);
}
.tt-rack-canvas.unlocked {
  border-style: dashed; border-color: var(--tt-green);
  background: radial-gradient(circle at 1px 1px, color-mix(in srgb,var(--divider-color) 75%,transparent) 1px, transparent 0);
  background-size: 24px 24px;
}
.tt-rack-canvas:not(.unlocked) .tt-drag-handle { display: none; }
.tt-depth-shelf {
  display: flex; flex-direction: column; gap: 6px; padding-bottom: 10px; margin-bottom: 10px;
  border-bottom: 1px solid var(--divider-color);
}
.tt-depth-shelf:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 2px; }
.tt-shelf-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 20px;
}
.tt-rack-box {
  position: absolute; background: var(--card-background-color);
  border: 1px solid var(--divider-color); border-radius: 14px;
  padding: 12px 14px; box-shadow: 0 6px 20px rgba(0,0,0,.22);
  user-select: none; transition: left .18s ease, top .18s ease;
}
.tt-rack-box.tinted {
  background: linear-gradient(145deg,
    color-mix(in srgb, var(--box-col) 24%, var(--card-background-color)),
    color-mix(in srgb, var(--box-col) 9%, var(--card-background-color)));
  border-color: color-mix(in srgb, var(--box-col) 60%, var(--divider-color));
}
.tt-rack-box.dragging-box { z-index: 50; box-shadow: 0 14px 36px rgba(0,0,0,.45); border-color: var(--tt-green); transition: none; }
.tt-rack-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px; }
.tt-rack-tools {
  position: absolute; top: -11px; right: 10px; z-index: 5;
  display: inline-flex; align-items: center; gap: 4px;
  background: var(--card-background-color); border: 1px solid var(--divider-color);
  border-radius: 999px; padding: 2px 6px; box-shadow: 0 3px 10px rgba(0,0,0,.35);
}
.tt-box-color {
  width: 20px; height: 20px; border: 1px solid var(--divider-color); border-radius: 50%;
  padding: 0; background: transparent; cursor: pointer; overflow: hidden;
}
.tt-box-color::-webkit-color-swatch-wrapper { padding: 0; }
.tt-box-color::-webkit-color-swatch { border: none; border-radius: 50%; }
.tt-box-color-clear {
  border: none; background: transparent; color: var(--secondary-text-color);
  font-size: 11px; cursor: pointer; padding: 0 3px; line-height: 1;
}
.tt-box-color-clear:hover { color: var(--tt-red); }
.tt-box-sensor-btn {
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); border-radius: 6px; padding: 2px 5px; font-size: 11px;
  cursor: pointer; line-height: 1.2;
}
.tt-box-sensor-btn:hover { border-color: var(--tt-green); color: var(--tt-green); }
.tt-rack-canvas:not(.unlocked) .tt-rack-tools { display: none; }

/* Sondes Température / Humidité + clignotement seuils */
.tt-env-badges { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.tt-env-pill {
  font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px;
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  color: var(--primary-text-color); white-space: nowrap; display: inline-flex; align-items: center; gap: 2px;
}
.tt-env-pill.warn { background: rgba(245,158,11,.18); border-color: #f59e0b; color: #fbbf24; }
.tt-env-pill.crit { background: rgba(239,68,68,.2); border-color: #ef4444; color: #f87171; }

@keyframes tt-overlay-pulse {
  0%, 100% { opacity: 0.15; }
  50%      { opacity: 1; }
}
@keyframes tt-overlay-blink {
  0%, 49%   { opacity: 1; }
  50%, 100% { opacity: 0; }
}
@keyframes tt-halo-warn {
  0%, 100% { box-shadow: 0 0 0 1px rgba(245,158,11,.55), 0 0 10px rgba(245,158,11,.20); }
  50%      { box-shadow: 0 0 0 3px rgba(251,191,36,.95), 0 0 26px rgba(245,158,11,.65); }
}
@keyframes tt-halo-crit {
  0%, 100% { box-shadow: 0 0 0 1.5px rgba(239,68,68,.65), 0 0 12px rgba(239,68,68,.28); }
  50%      { box-shadow: 0 0 0 3.5px rgba(248,113,113,1), 0 0 32px rgba(239,68,68,.80); }
}
@keyframes tt-pill-bounce {
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.12); }
}
.tt-alert-warn, .tt-alert-crit { position: relative; }
.tt-rack-box.tt-alert-warn, .tt-rack-box.tt-alert-crit { position: absolute; }
.tt-alert-warn::before, .tt-alert-crit::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 0;
}
.tt-alert-warn > *, .tt-alert-crit > * { position: relative; z-index: 1; }
.tt-alert-warn::before {
  background: linear-gradient(145deg, rgba(245,158,11,.36), rgba(245,158,11,.14));
  animation: tt-overlay-pulse 1.8s ease-in-out infinite;
}
.tt-alert-crit::before {
  background: linear-gradient(145deg, rgba(239,68,68,.42), rgba(239,68,68,.16));
  animation: tt-overlay-pulse 1.1s ease-in-out infinite;
}
.tt-alert-warn { animation: tt-halo-warn 1.8s ease-in-out infinite; border-color: #f59e0b !important; }
.tt-alert-crit { animation: tt-halo-crit 1.1s ease-in-out infinite; border-color: #ef4444 !important; }
.tt-alert-warn.fx-blink::before { animation: tt-overlay-blink 1.1s step-end infinite; }
.tt-alert-crit.fx-blink::before { animation: tt-overlay-blink 0.75s step-end infinite; }
.tt-alert-warn.fx-blink { animation: tt-halo-warn 1.1s step-end infinite; }
.tt-alert-crit.fx-blink { animation: tt-halo-crit 0.75s step-end infinite; }
.tt-alert-warn.fx-subtle::before { animation: none; opacity: 0.22; }
.tt-alert-crit.fx-subtle::before { animation: none; opacity: 0.26; }
.tt-alert-warn.fx-subtle { animation: none; box-shadow: 0 0 0 2px rgba(245,158,11,.75), 0 0 16px rgba(245,158,11,.35); }
.tt-alert-crit.fx-subtle { animation: none; box-shadow: 0 0 0 2.5px rgba(239,68,68,.9), 0 0 22px rgba(239,68,68,.5); }
.tt-alert-warn .tt-env-pill.warn, .tt-alert-crit .tt-env-pill.crit { animation: tt-pill-bounce 1.2s ease-in-out infinite; }
.tt-color-picker-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
  border: 1px solid var(--divider-color); cursor: pointer; font-size: 11px; font-weight: 700;
  background: linear-gradient(90deg, rgba(255,42,42,.22), rgba(255,180,0,.22), rgba(34,197,94,.22), rgba(59,130,246,.22), rgba(168,85,247,.22));
  color: var(--primary-text-color); position: relative;
}
.tt-color-picker-btn input[type=color] {
  position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer;
}
.tt-depth-shelf.tt-alert-warn, .tt-rack-row.tt-alert-warn {
  border: 1.5px solid #f59e0b; border-radius: 9px; padding: 6px;
}
.tt-depth-shelf.tt-alert-crit, .tt-rack-row.tt-alert-crit {
  border: 1.5px solid #ef4444; border-radius: 9px; padding: 6px;
}
.tt-ams-unit {
  border-radius: 10px; padding: 8px 10px; margin-top: 8px;
  border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.025);
  transition: border-color .15s;
}
.tt-ams-unit .tt-ams-grp-lbl { margin-top: 0; margin-bottom: 6px; }
.tt-ams-unit .tt-ams-grid { display: flex; gap: 6px; flex-wrap: wrap; justify-content: space-evenly; }
.tt-ams-unit .tt-ams-slot { flex: none; }

/* Modale configuration sondes */
.tt-env-overlay {
  display: none; position: fixed; inset: 0; background: rgba(0,0,0,.55);
  backdrop-filter: blur(3px); z-index: 120; align-items: center; justify-content: center; padding: 16px;
}
.tt-env-overlay.open { display: flex; }
.tt-env-modal {
  width: 100%; max-width: 520px; max-height: 86vh; overflow-y: auto; overflow-x: hidden;
  background: var(--card-background-color); border: 1px solid var(--divider-color);
  border-radius: 16px; padding: 16px; box-shadow: 0 20px 50px rgba(0,0,0,.6);
  display: flex; flex-direction: column; gap: 12px; color: var(--primary-text-color); box-sizing: border-box;
}
.tt-env-mhead { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.tt-env-mhead h3 { margin: 0; font-size: 15px; }
.tt-env-sec {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; min-width: 0;
}
.tt-env-sec-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--secondary-text-color); }
.tt-env-grid2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
.tt-env-field { display: flex; flex-direction: column; gap: 3px; font-size: 11px; color: var(--secondary-text-color); min-width: 0; }
.tt-env-field select, .tt-env-field input {
  width: 100%; min-width: 0; box-sizing: border-box;
  padding: 7px 8px; border-radius: 7px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color); font-size: 12px;
  text-overflow: ellipsis;
}
.tt-env-swatches { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.tt-env-swatch {
  width: 22px; height: 22px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0;
}
.tt-env-swatch.active { border-color: #fff; box-shadow: 0 0 0 2px var(--tt-green); }
details.tt-env-details {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 8px 12px; min-width: 0;
}
details.tt-env-details summary {
  cursor: pointer; font-size: 11.5px; font-weight: 700; text-transform: uppercase;
  letter-spacing: .04em; color: var(--secondary-text-color); list-style: none;
  display: flex; justify-content: space-between; align-items: center;
}
details.tt-env-details[open] summary { color: var(--primary-text-color); margin-bottom: 8px; }
.tt-env-sub-item { border-top: 1px solid var(--divider-color); padding-top: 7px; margin-top: 7px; }
.tt-env-sub-item:first-of-type { border-top: none; padding-top: 0; margin-top: 0; }
.tt-env-mfoot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.tt-rack-title { font-size: 13px; font-weight: 700; color: var(--primary-text-color); display: flex; align-items: center; gap: 6px; }
.tt-rack-title small { color: var(--secondary-text-color); font-weight: 500; }
.tt-drag-handle {
  cursor: grab; padding: 2px 6px; border-radius: 6px; color: var(--secondary-text-color);
  font-size: 13px; line-height: 1; border: 1px solid transparent;
}
.tt-drag-handle:hover { background: var(--secondary-background-color); border-color: var(--divider-color); color: var(--primary-text-color); }
.tt-drag-handle:active { cursor: grabbing; }

.tt-col-nums { display: flex; gap: 5px; padding-left: 22px; margin-bottom: 3px; }
.tt-col-nums span { width: 34px; text-align: center; font-size: 9px; color: var(--secondary-text-color); font-weight: 600; }
.tt-rack-row { display: flex; align-items: center; gap: 5px; margin-bottom: 5px; }
.tt-rack-lvl { width: 17px; text-align: center; font-size: 10px; font-weight: 700; color: var(--secondary-text-color); }

/* 3D Escalier pour racks multi-profondeurs */
.tt-depth-stack { position: relative; padding-bottom: 4px; }
.tt-depth-layer { display: flex; gap: 5px; transition: opacity .15s; }
.tt-depth-layer.is-back { position: absolute; opacity: .82; }
.tt-depth-layer.is-front { position: relative; }
.tt-depth-layer:hover { z-index: 15 !important; opacity: 1; }

/* Capsules bobines Studio+ */
.tt-rslot {
  width: 34px; height: 58px; border-radius: 7px; position: relative; flex: none;
  border: 1.5px dashed color-mix(in srgb,var(--divider-color) 140%,transparent);
  background: color-mix(in srgb,var(--secondary-background-color) 65%,transparent);
  display: flex; align-items: flex-end; justify-content: center; overflow: hidden;
  transition: transform .13s, border-color .13s, box-shadow .13s, opacity .16s;
}
:where(.tt-depth-layer) .tt-rslot { background-color: var(--secondary-background-color); }
:where(.tinted) .tt-rslot { background-color: var(--card-background-color); border: 1px solid color-mix(in srgb, var(--box-col) 28%, var(--card-background-color)); }
.tt-rslot.occupied { border-style: solid; border-color: var(--divider-color); cursor: grab; background: var(--card-background-color); }
.tt-rslot.occupied:hover { transform: translateY(-3px) scale(1.06); z-index: 20; border-color: #fff; box-shadow: 0 6px 14px rgba(0,0,0,.45); }
.tt-rslot.drag-over { border-color: var(--tt-green) !important; border-style: solid !important; box-shadow: 0 0 0 3px rgba(16,185,129,.35); transform: scale(1.08); }
.tt-rslot.dimmed { opacity: .2; filter: grayscale(.6); }
.tt-rslot.highlighted { border-color: #fff; box-shadow: 0 0 0 2px var(--tt-green), 0 0 14px rgba(16,185,129,.6); transform: translateY(-2px); }
.tt-rslot.locked {
  border-style: solid; border-color: rgba(255,255,255,.12); align-items: center; font-size: 12px;
  background: repeating-linear-gradient(-45deg, rgba(255,255,255,.04) 0 6px, transparent 6px 12px);
  cursor: pointer; opacity: .75;
}
.tt-rslot.locked:hover { border-color: var(--tt-red); opacity: 1; }
.tt-rslot.ghost { position: relative; border-style: dashed; cursor: pointer; }
.tt-rslot.ghost > * { opacity: .32; filter: saturate(.6); }
.tt-rslot.ghost::after { content: "🖨"; position: absolute; top: 1px; left: 2px; font-size: 10px; line-height: 1; }
.tt-rslot.can-block { cursor: pointer; }
.tt-rslot.can-block:hover { border-color: var(--tt-red) !important; background: rgba(239,68,68,.12); }

/* Mode Photos dans la vue Racks — MÊME gabarit exact (34×58) que Jauge : zéro décalage ! */
.tt-racks-photo .tt-rslot.occupied, .tt-racks-photo .tt-rslot.ghost {
  padding: 2px; border-width: 2px; flex-direction: column; justify-content: space-between; align-items: stretch; gap: 2px;
}
.tt-ams-slot.occupied {
  position: relative; padding: 2px; border-width: 2px; box-sizing: border-box;
  flex-direction: column; justify-content: space-between; align-items: stretch; gap: 2px; overflow: hidden;
}
.tt-ams-slot.occupied .tt-ams-code-badge {
  position: absolute; top: 3px; left: 3px; z-index: 2;
  font-size: 9px; font-weight: 800; padding: 1px 4px; border-radius: 4px;
  background: rgba(10,14,22,.82); color: #fff; line-height: 1.2;
}
.tt-ams-slot.occupied .tt-rslot-photo,
.tt-ams-slot.occupied .tt-rslot-solid { border-radius: 6px; }
.tt-rslot-photo { width: 100%; flex: 1; min-height: 0; object-fit: cover; border-radius: 4px; display: block; background: #fff; }
.tt-rslot-solid { width: 100%; flex: 1; min-height: 0; border-radius: 4px; }
.tt-rslot-mini-bar { height: 4px; width: 100%; border-radius: 99px; background: rgba(0,0,0,.45); overflow: hidden; flex: none; }
.tt-rslot-mini-bar > i { display: block; height: 100%; border-radius: 99px; }

/* Tooltip enrichi façon Studio (respecte le thème Home Assistant) */
.tt-tip {
  position: fixed; pointer-events: none; z-index: 999; display: none;
  background: var(--card-background-color); color: var(--primary-text-color); border: 1px solid var(--divider-color);
  border-radius: 12px; padding: 10px 12px; box-shadow: 0 12px 32px rgba(0,0,0,.45); min-width: 225px;
}
.tt-tip.show { display: block; }
.tt-tip-row { display: flex; align-items: center; gap: 10px; }
.tt-tip-thumb { width: 52px; height: 52px; border-radius: 10px; object-fit: cover; flex: none; background: #fff; border: 2px solid var(--tip-col, #888); }
.tt-tip-info { flex: 1; min-width: 0; }
.tt-tip-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tt-tip-sw { width: 14px; height: 24px; border-radius: 4px; flex: none; border: 1px solid var(--divider-color); }
.tt-tip-brand { font-size: 13px; font-weight: 800; color: var(--primary-text-color); }
.tt-tip-sub { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-tip-slot { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 6px; background: rgba(245,158,11,.15); color: #f59e0b; border: 1px solid rgba(245,158,11,.45); white-space: nowrap; }
.tt-tip-meta { display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; margin-top: 8px; }
.tt-tip-pct { font-weight: 800; color: #f59e0b; }
.tt-tip-bar { height: 4px; border-radius: 99px; background: var(--divider-color); margin-top: 5px; overflow: hidden; }
.tt-tip-bar > i { display: block; height: 100%; border-radius: 99px; }
.tt-rslot-fill {
  width: 100%; border-radius: 4px; display: flex; align-items: center; justify-content: center;
  transition: height .2s ease;
}
.tt-rslot-mat {
  font-size: 7.5px; font-weight: 800; padding: 1px 2px; border-radius: 3px;
  background: rgba(0,0,0,.58); color: #fff; pointer-events: none;
}

/* Imprimante / AMS sur le canvas */
.tt-dot-on { width: 8px; height: 8px; border-radius: 50%; background: var(--tt-green); box-shadow: 0 0 6px var(--tt-green); }
.tt-rack-box.offline .tt-dot-on { background: var(--disabled-text-color, #9e9e9e); box-shadow: none; }
.tt-rack-box.offline .tt-ams-slot:not(.dimmed) { opacity: .55; filter: grayscale(.7); }
.tt-ams-grp-lbl { font-size: 9px; font-weight: 700; color: var(--secondary-text-color); letter-spacing: .06em; text-transform: uppercase; margin: 6px 0 4px; }
.tt-ams-grid { display: flex; gap: 6px; flex-wrap: wrap; }
.tt-ams-slot {
  width: 34px; height: 58px; border-radius: 7px; border: 1.5px dashed var(--divider-color); box-sizing: border-box;
  background: var(--secondary-background-color); display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 3px; position: relative; overflow: hidden;
  transition: all .14s;
}
.tt-ams-slot.occupied { border-style: solid; border-color: rgba(255,255,255,.25); cursor: grab; }
.tt-ams-slot.occupied:hover { transform: translateY(-2px); border-color: #fff; }
.tt-ams-slot.drag-over { border-color: var(--tt-green); border-style: solid; box-shadow: 0 0 0 3px rgba(16,185,129,.35); transform: scale(1.06); }
.tt-ams-code { font-size: 9px; font-weight: 700; background: rgba(0,0,0,.55); color: #fff; padding: 1px 4px; border-radius: 4px; z-index: 2; }
.tt-ams-mat { font-size: 9px; font-weight: 800; background: rgba(0,0,0,.62); color: #fff; padding: 1px 4px; border-radius: 4px; z-index: 2; }

.tt-ams-slot.dimmed { opacity: .2; filter: grayscale(.6); }
.tt-ams-slot.occupied.mismatch { border: 2px solid #f59e0b !important; }
.tt-ams-slot.mismatch::after { content: "⚠"; position: absolute; top: 1px; right: 2px; z-index: 3; color: #f59e0b; font-size: 12px; text-shadow: 0 0 3px #000; }
.tt-mismatch-banner { display: flex; flex-direction: column; gap: 3px; margin: 8px 12px; padding: 8px 12px; border: 1px solid #f59e0b; border-radius: 10px; background: rgba(245,158,11,.12); color: var(--primary-text-color); font-size: 12px; }
.tt-mismatch-sugg { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-left: 15px; }
.tt-mismatch-sugg button { font: inherit; color: inherit; cursor: pointer; padding: 3px 8px; border-radius: 999px; border: 1px solid var(--divider-color); background: var(--card-background-color); }
.tt-mismatch-sugg button.match { border-color: var(--tt-green); }
.tt-mismatch-sugg em { color: var(--secondary-text-color); }
.tt-mismatch-banner i { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 50%; border: 1px solid var(--divider-color); }
.tt-ams-slot.highlighted { border-color: #fff; box-shadow: 0 0 0 2px var(--tt-green), 0 0 14px rgba(16,185,129,.6); transform: translateY(-2px); }

/* Zone Non rangées */
.tt-unplaced {
  background: var(--secondary-background-color); border: 1.5px dashed var(--divider-color);
  border-radius: 12px; padding: 10px 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 54px;
  transition: all .15s; box-sizing: border-box;
}
.tt-unplaced.is-side {
  flex: 0 0 205px; flex-direction: column; align-items: stretch; flex-wrap: nowrap;
  gap: 8px; overflow-y: auto;
}
.tt-unplaced.is-side.is-photo { flex: 0 0 162px; }
.tt-unplaced-items { display: contents; }
.tt-unplaced.is-side .tt-unplaced-items { display: flex; flex-wrap: wrap; gap: 7px; align-content: flex-start; }
.tt-unplaced.focus-unplaced { border-color: var(--tt-green); border-style: solid; box-shadow: 0 0 0 2px rgba(16,185,129,.22); }
.tt-unplaced.drag-over { border-color: #f59e0b; background: rgba(245,158,11,.1); }
.tt-unplaced-lbl { font-size: 11px; font-weight: 700; color: var(--secondary-text-color); margin-right: 4px; }
.tt-unplaced-lbl small { font-weight: 500; opacity: .85; }
.tt-unplaced.is-side .tt-unplaced-lbl { margin-right: 0; line-height: 1.3; }
.tt-unplaced.is-side .tt-unplaced-lbl small { display: block; font-size: 9.5px; margin-top: 2px; }
.tt-unplaced-chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border-radius: 999px;
  background: var(--card-background-color); border: 1px solid var(--divider-color);
  cursor: grab; font-size: 11px; font-weight: 600; color: var(--primary-text-color);
  transition: opacity .15s, border-color .15s, box-shadow .15s, transform .15s;
}
.tt-unplaced.is-side .tt-unplaced-chip { max-width: 100%; overflow: hidden; }
.tt-unplaced.is-side .tt-unplaced-chip span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 720px) {
  .tt-rk-body.is-side { flex-direction: column; }
  .tt-unplaced.is-side, .tt-unplaced.is-side.is-photo { flex: none; width: auto; }
}
.tt-unplaced-chip:hover { border-color: var(--tt-green); }
.tt-unplaced-chip.dimmed { opacity: .22; filter: grayscale(.6); }
.tt-unplaced-chip.highlighted { border-color: var(--tt-green); box-shadow: 0 0 0 2px rgba(16,185,129,.45); transform: translateY(-1px); }
.tt-unplaced-photo {
  width: 38px; height: 58px; border-radius: 8px; padding: 2px; box-sizing: border-box;
  border: 2px solid var(--divider-color); background: #1c2333; cursor: grab;
  display: flex; flex-direction: column; justify-content: space-between; gap: 2px;
  transition: transform .13s, opacity .15s, box-shadow .15s, border-color .15s;
}
.tt-unplaced-photo:hover { transform: translateY(-2px) scale(1.05); border-color: #fff !important; }
.tt-unplaced-photo.dimmed { opacity: .22; filter: grayscale(.6); }
.tt-unplaced-photo.highlighted { box-shadow: 0 0 0 2px var(--tt-green), 0 0 12px rgba(16,185,129,.55); transform: translateY(-2px); }
.tt-unplaced-sw { width: 13px; height: 13px; border-radius: 50%; border: 1px solid var(--divider-color); flex: none; }

/* Tooltip flottant Racks */
.tt-tip {
  position: fixed; pointer-events: none; z-index: 999; display: none;
  background: #0f172a; color: #f8fafc; border: 1px solid rgba(255,255,255,.18);
  border-radius: 10px; padding: 8px 10px; box-shadow: 0 10px 28px rgba(0,0,0,.6); min-width: 175px;
}
.tt-tip.show { display: block; }
.tt-tip-top { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.tt-tip-sw { width: 18px; height: 18px; border-radius: 5px; border: 1px solid rgba(255,255,255,.25); flex: none; }
.tt-tip-name { font-size: 12px; font-weight: 700; }
.tt-tip-sub { font-size: 10px; color: #94a3b8; }
.tt-tip-meta { display: flex; justify-content: space-between; font-size: 11px; margin-top: 4px; }

.tt-filters-bar {
  display: flex; align-items: center; gap: 8px; padding: 8px 16px; flex-wrap: wrap;
  border-bottom: 1px solid var(--divider-color);
}
.tt-filters {
  display: flex; gap: 5px; flex-wrap: wrap; align-items: center;
}
.tt-filters-bar .tt-rk-lock, .tt-filters-bar .tt-rk-reset {
  padding: 3px 10px; border-radius: 20px;
}
.tt-filter {
  font-size: 11px; padding: 3px 11px; border-radius: 20px;
  border: 1px solid var(--divider-color); background: transparent;
  color: var(--secondary-text-color); cursor: pointer; transition: all .12s; white-space: nowrap;
}
.tt-filter:hover { border-color: var(--tt-green); color: var(--tt-green); }
.tt-filter.active { background: var(--tt-green); color: #fff; border-color: var(--tt-green); }

/* Grille */
.tt-grid-wrap { padding: 12px 16px 16px; }
.tt-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 10px; }
@media (max-width: 480px) { .tt-grid { grid-template-columns: repeat(2, 1fr); } }

/* Carte bobine */
.tt-spool {
  background: var(--card-background-color); border: 1px solid var(--divider-color);
  border-radius: 12px; overflow: hidden; cursor: pointer;
  transition: border-color .12s, transform .1s; position: relative;
}
.tt-spool:hover { border-color: var(--tt-green); transform: translateY(-1px); }
.tt-spool.selected { border: 2px solid var(--tt-green); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tt-green) 15%, transparent); }
.tt-spool.low-stock { border-color: var(--tt-red); }
.tt-spool.low-stock.selected { border-color: var(--tt-red); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tt-red) 15%, transparent); }

.tt-spool-img-wrap { width: 100%; aspect-ratio: 1/1; overflow: hidden; position: relative; background: var(--secondary-background-color); }
.tt-spool-img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .2s; }
.tt-spool:hover .tt-spool-img { transform: scale(1.03); }
.tt-spool-color { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.tt-spool-body { padding: 8px 9px 9px; }
.tt-spool-name { font-size: 12px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 2px; }
.tt-spool-sub  { font-size: 10px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 6px; }
.tt-spool-foot { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.tt-spool-weight { font-size: 12px; font-weight: 500; color: var(--primary-text-color); }
.tt-bar { height: 3px; border-radius: 2px; background: var(--divider-color); margin-top: 6px; }
.tt-bar-fill { height: 100%; border-radius: 2px; }

/* Tags */
.tt-tag { font-size: 9px; padding: 2px 5px; border-radius: 4px; font-weight: 500; white-space: nowrap; }
.tt-tag-plus   { background: #fff3e0; color: #bf360c; }
.tt-tag-base   { background: #e8f5e9; color: #1b5e20; }
.tt-tag-ams    { background: #e1f5ee; color: #0f6e56; }
.tt-tag-room   { background: #e6f1fb; color: var(--tt-blue); }
.tt-tag-refill { background: #fce4ec; color: #880e4f; }
.tt-tag-eco    { background: #e8f5e9; color: #1b5e20; }

/* Badge twin — logo chaîne */
.tt-twin-dot {
  position: absolute; top: 6px; right: 6px;
  height: 20px; padding: 0 5px; border-radius: 10px;
  background: rgba(24,95,165,.8); backdrop-filter: blur(4px);
  display: flex; align-items: center; gap: 3px;
}
.tt-twin-dot svg { width: 11px; height: 11px; color: #fff; }
.tt-twin-dot span { font-size: 9px; font-weight: 500; color: #fff; }

/* Overlay */
.tt-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 99; }
.tt-overlay.open { display: block; }

/* Panneau */
.tt-panel {
  position: fixed; top: 0; right: 0; bottom: 0; width: var(--tt-panel-w);
  background: var(--card-background-color); border-left: 1px solid var(--divider-color);
  display: flex; flex-direction: column;
  transform: translateX(100%); transition: transform .28s cubic-bezier(.4,0,.2,1);
  overflow: hidden; z-index: 100; box-shadow: -4px 0 24px rgba(0,0,0,.18);
}
.tt-panel.open { transform: translateX(0); }
.tt-panel.modal {
  top: 50%; left: 50%; right: auto; bottom: auto;
  width: min(440px, 94vw); max-height: 88vh;
  border: 1px solid var(--divider-color); border-radius: 18px;
  box-shadow: 0 24px 64px rgba(0,0,0,.62);
  transform: translate(-50%, -46%) scale(.96); opacity: 0; pointer-events: none;
  transition: transform .22s cubic-bezier(.16,1,.3,1), opacity .18s ease;
}
.tt-panel.modal.open {
  transform: translate(-50%, -50%) scale(1); opacity: 1; pointer-events: auto;
}
@media (max-width: 700px) { .tt-panel:not(.modal) { width: 100%; border-left: none; } }

/* Panneau — Hero compact horizontal + badges sombres + boutons rapides + Empl. 3 choix */
.tt-hero {
  padding: 12px 14px; display: flex; gap: 12px; align-items: center; flex-shrink: 0;
  border-bottom: 1px solid var(--divider-color);
  background: linear-gradient(135deg, color-mix(in srgb, var(--hero-col, #888) 18%, transparent), transparent 68%);
}
.tt-hero-thumb {
  width: 78px; height: 78px; border-radius: 12px; flex: none; overflow: hidden;
  border: 2px solid var(--hero-col, var(--divider-color)); background: #fff;
  box-shadow: 0 4px 14px rgba(0,0,0,.35); display: flex; align-items: center; justify-content: center;
}
.tt-hero-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tt-hero-info { flex: 1; min-width: 0; }
.tt-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.tt-hero-name { font-size: 15px; font-weight: 700; color: var(--primary-text-color); display: flex; align-items: center; gap: 6px; min-width: 0; }
.tt-hero-name span.lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-hero-sw { width: 12px; height: 12px; border-radius: 50%; flex: none; border: 1px solid rgba(255,255,255,.35); }
.tt-hero-sub { font-size: 10.5px; color: var(--secondary-text-color); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-hero-gauge { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.tt-hero-bar { flex: 1; height: 5px; border-radius: 99px; background: var(--divider-color); overflow: hidden; }
.tt-hero-bar > i { display: block; height: 100%; border-radius: 99px; transition: width .2s; }
.tt-hero-w { font-size: 11.5px; font-weight: 700; color: var(--primary-text-color); white-space: nowrap; }
.tt-panel-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; padding: 0 !important; border: none !important; }
.tt-b-dark { font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; display: inline-flex; align-items: center; gap: 3px; }
.tt-b-loc  { background: rgba(56,189,248,.16); color: #7dd3fc; border: 1px solid rgba(56,189,248,.35); }
.tt-b-ams  { background: rgba(16,185,129,.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,.4); }
.tt-b-ref  { background: rgba(16,185,129,.16); color: #6ee7b7; border: 1px solid rgba(16,185,129,.35); }
.tt-b-plus { background: linear-gradient(135deg,#f59e0b,#d97706); color: #111827; }
.tt-b-base { background: #e2e8f0; color: #0f172a; }
.tt-b-twin { background: rgba(99,102,241,.22); color: #c7d2fe; border: 1px solid rgba(99,102,241,.4); }

.tt-tab { display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
.tt-tab svg { width: 14px; height: 14px; flex: none; }

.tt-quick-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; margin: 4px 0 8px; }
.tt-qbtn {
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); border-radius: 7px; padding: 6px 2px;
  font-size: 10.5px; font-weight: 700; cursor: pointer; transition: all .12s;
}
.tt-qbtn:hover { border-color: var(--tt-green); color: var(--tt-green); }

details.tt-tare-details {
  margin-top: 10px; background: var(--secondary-background-color);
  border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px 10px;
}
details.tt-tare-details summary {
  cursor: pointer; font-size: 11.5px; font-weight: 600; color: var(--secondary-text-color);
  display: flex; justify-content: space-between; align-items: center; list-style: none;
}
details.tt-tare-details[open] summary { color: var(--primary-text-color); margin-bottom: 8px; }

.tt-kv-list { display: flex; flex-direction: column; gap: 5px; }
.tt-kv-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 9px; border-radius: 7px; background: var(--secondary-background-color); font-size: 11.5px;
}
.tt-kv-lbl { color: var(--secondary-text-color); white-space: nowrap; }
.tt-kv-val { display: inline-flex; align-items: center; gap: 6px; color: var(--primary-text-color); font-weight: 600; min-width: 0; }
.tt-kv-val span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tt-copy-btn {
  border: 1px solid var(--divider-color); background: var(--card-background-color);
  color: var(--secondary-text-color); border-radius: 5px; padding: 1px 6px; font-size: 10px; cursor: pointer; flex: none;
}
.tt-copy-btn:hover { border-color: var(--tt-green); color: var(--tt-green); }

.tt-loc-seg3 {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
  background: var(--secondary-background-color); padding: 4px;
  border-radius: 10px; border: 1px solid var(--divider-color);
}
.tt-loc-seg3 button {
  border: none; background: transparent; color: var(--secondary-text-color);
  padding: 7px 6px; border-radius: 7px; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: all .15s;
}
.tt-loc-seg3 button.active { background: var(--tt-green); color: #fff; }
.tt-loc-none-box {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 10px;
  font-size: 12px; color: var(--secondary-text-color);
}

.tt-panel-head {
  display: flex; align-items: center; padding: 10px 12px;
  border-bottom: 1px solid var(--divider-color); gap: 8px; flex-shrink: 0;
}
.tt-panel-close {
  width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--divider-color);
  background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center;
  color: var(--secondary-text-color); flex-shrink: 0;
}
.tt-panel-close:hover { background: var(--secondary-background-color); }
.tt-panel-head-name { font-size: 13px; font-weight: 500; color: var(--primary-text-color); flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.tt-panel-img-wrap { width: 100%; overflow: hidden; flex-shrink: 0; position: relative; background: var(--secondary-background-color); }
.tt-panel-img   { width: 100%; height: auto; max-height: 240px; object-fit: contain; display: block; }
.tt-panel-color { width: 100%; aspect-ratio: 4/3; max-height: 180px; display: flex; align-items: center; justify-content: center; }
.tt-panel-badges { position: absolute; top: 8px; left: 8px; display: flex; gap: 4px; flex-wrap: wrap; }
.tt-panel-badge { font-size: 9px; padding: 2px 7px; border-radius: 4px; font-weight: 500; backdrop-filter: blur(4px); }

.tt-panel-body { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 14px; }
.tt-section-label { font-size: 10px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 7px; }

/* Poids */
.tt-weight-box { background: var(--secondary-background-color); border-radius: 8px; padding: 10px; }
.tt-weight-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; }
.tt-weight-val { font-size: 24px; font-weight: 500; color: var(--primary-text-color); }
.tt-weight-cap { font-size: 11px; color: var(--secondary-text-color); }
.tt-w-bar { height: 4px; border-radius: 2px; background: var(--divider-color); margin-bottom: 8px; }
.tt-w-bar-fill { height: 100%; border-radius: 2px; }
input[type=range].tt-range { width: 100%; margin: 0 0 8px; cursor: pointer; accent-color: var(--tt-green); }
.tt-weight-row2 { display: flex; gap: 6px; margin-bottom: 8px; }
.tt-w-input {
  flex: 1; height: 32px; padding: 0 8px; font-size: 13px;
  border-radius: 6px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color); outline: none;
}
.tt-w-input:focus { border-color: var(--tt-green); }
.tt-btn-save {
  height: 32px; padding: 0 14px; border-radius: 6px; border: none;
  background: var(--tt-green); color: #fff; font-size: 12px; font-weight: 500; cursor: pointer;
}
.tt-btn-save:hover { opacity: .85; }
.tt-btn-save:disabled { opacity: .5; cursor: default; }
.tt-w-note { font-size: 11px; color: var(--secondary-text-color); margin-top: 4px; }

/* Tare */
.tt-tare-row { display: flex; gap: 6px; align-items: center; margin-top: 8px; }
.tt-tare-label { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; }
.tt-tare-input {
  width: 80px; height: 28px; padding: 0 7px; font-size: 12px;
  border-radius: 6px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color); outline: none;
}
.tt-tare-input:focus { border-color: var(--tt-green); }
.tt-btn-tare {
  height: 28px; padding: 0 10px; border-radius: 6px;
  border: 1px solid var(--divider-color); background: transparent;
  color: var(--primary-text-color); font-size: 11px; cursor: pointer;
}
.tt-btn-tare:hover { background: var(--secondary-background-color); }

/* Emplacement */
.tt-loc-rows { display: flex; flex-direction: column; gap: 7px; }
.tt-loc-row  { display: flex; align-items: center; gap: 8px; }
.tt-loc-lbl  { font-size: 11px; color: var(--secondary-text-color); width: 44px; flex-shrink: 0; }
.tt-loc-sel  {
  flex: 1; height: 30px; font-size: 12px; padding: 0 7px;
  border-radius: 6px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color); outline: none;
}
.tt-loc-sel:focus { border-color: var(--tt-green); }
.tt-btn-ams {
  margin-top: 4px; height: 30px; padding: 0 12px; border-radius: 6px;
  border: 1px solid var(--tt-green); background: transparent; color: var(--tt-green);
  font-size: 11px; font-weight: 500; cursor: pointer; width: 100%;
}
.tt-btn-ams:hover { background: color-mix(in srgb, var(--tt-green) 10%, transparent); }

/* Températures */
.tt-temp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.tt-temp-chip { background: var(--secondary-background-color); border-radius: 7px; padding: 8px; text-align: center; }
.tt-temp-lbl  { font-size: 10px; color: var(--secondary-text-color); margin-bottom: 3px; }
.tt-temp-val  { font-size: 13px; font-weight: 500; color: var(--primary-text-color); }

/* Liens */
.tt-links { display: flex; gap: 5px; flex-wrap: wrap; }
.tt-link-btn { font-size: 11px; padding: 4px 9px; border-radius: 5px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-color); text-decoration: none; display: inline-block; }
.tt-link-btn:hover { background: var(--secondary-background-color); }

/* Info rows */
.tt-info-row { display: flex; justify-content: space-between; font-size: 11px; padding: 4px 0; border-bottom: 1px solid var(--divider-color); }
.tt-info-row:last-child { border-bottom: none; }
.tt-info-k { color: var(--secondary-text-color); }
.tt-info-v { color: var(--primary-text-color); font-weight: 500; text-align: right; max-width: 180px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.tt-empty { grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--secondary-text-color); font-size: 13px; }

/* ── Popup QR code ── */
.tt-qr-overlay {
  display: none; position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 200;
  align-items: center; justify-content: center;
}
.tt-qr-overlay.open { display: flex; }
.tt-qr-modal {
  background: var(--card-background-color); border-radius: 14px;
  box-shadow: 0 8px 40px rgba(0,0,0,.28); width: min(460px, 95vw);
  max-height: 90vh; display: flex; flex-direction: column; overflow: hidden;
}
.tt-qr-head {
  display: flex; align-items: center; padding: 14px 16px;
  border-bottom: 1px solid var(--divider-color); gap: 8px; flex-shrink: 0;
}
.tt-qr-head-title { flex: 1; font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
.tt-qr-body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.tt-qr-section { background: var(--secondary-background-color); border-radius: 10px; padding: 12px 14px; }
.tt-qr-section-title { font-size: 10px; font-weight: 600; color: var(--secondary-text-color);
  text-transform: uppercase; letter-spacing: .07em; margin-bottom: 10px; }
.tt-qr-url-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 12px; }
.tt-qr-url-row:last-child { margin-bottom: 0; }
.tt-qr-badge { font-size: 9px; padding: 2px 6px; border-radius: 8px; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
.tt-qr-badge-local  { background: rgba(29,158,117,.15); color: #1D9E75; }
.tt-qr-badge-remote { background: rgba(24,95,165,.15); color: #185FA5; }
.tt-qr-url-val { font-size: 11px; font-family: monospace; color: var(--primary-text-color); word-break: break-all; }
.tt-qr-url-miss { font-size: 11px; color: var(--secondary-text-color); font-style: italic; }
.tt-qr-field label {
  display: block; font-size: 10px; font-weight: 600; color: var(--secondary-text-color);
  text-transform: uppercase; letter-spacing: .07em; margin-bottom: 5px;
}
.tt-qr-token-wrap { display: flex; gap: 6px; align-items: center; }
.tt-qr-token-input {
  flex: 1; height: 34px; padding: 0 10px; font-size: 12px; font-family: monospace;
  border-radius: 8px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color); outline: none;
}
.tt-qr-token-input:focus { border-color: var(--tt-green); }
.tt-qr-eye {
  height: 34px; width: 34px; border-radius: 8px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--secondary-text-color);
  cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.tt-qr-eye:hover { border-color: var(--tt-green); color: var(--tt-green); }
.tt-qr-warn {
  font-size: 11px; color: #f97316;
  background: rgba(249,115,22,.08); border: 1px solid rgba(249,115,22,.2);
  border-radius: 7px; padding: 8px 10px; margin-top: 8px;
}
.tt-qr-btn {
  width: 100%; height: 38px; border-radius: 8px; border: none;
  background: var(--tt-green); color: #fff; font-size: 13px; font-weight: 600;
  cursor: pointer; transition: opacity .15s; margin-top: 2px;
}
.tt-qr-btn:hover { opacity: .88; }
.tt-qr-btn:disabled { opacity: .4; cursor: not-allowed; }
.tt-qr-code-wrap {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
}
#tt-qr-container { background: #fff; padding: 12px; border-radius: 10px; display: inline-block; }
#tt-qr-container canvas, #tt-qr-container img { display: block; }
.tt-qr-instructions {
  background: rgba(29,158,117,.07); border: 1px solid rgba(29,158,117,.2);
  border-radius: 8px; padding: 12px 14px; font-size: 11px; line-height: 1.7;
  color: var(--primary-text-color); width: 100%;
}
.tt-qr-instructions strong { color: var(--tt-green); }
.tt-qr-instructions ol { padding-left: 16px; margin-top: 4px; }

/* ── Panneau — structure principale ── */
.tt-panel { display:flex; flex-direction:column; overflow:hidden; }
/* Panneau — Hero compact horizontal + badges sombres + boutons rapides + Empl. 3 choix */
.tt-hero {
  padding: 12px 14px; display: flex; gap: 12px; align-items: center; flex-shrink: 0;
  border-bottom: 1px solid var(--divider-color);
  background: linear-gradient(135deg, color-mix(in srgb, var(--hero-col, #888) 18%, transparent), transparent 68%);
}
.tt-hero-thumb {
  width: 78px; height: 78px; border-radius: 12px; flex: none; overflow: hidden;
  border: 2px solid var(--hero-col, var(--divider-color)); background: #fff;
  box-shadow: 0 4px 14px rgba(0,0,0,.35); display: flex; align-items: center; justify-content: center;
}
.tt-hero-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tt-hero-info { flex: 1; min-width: 0; }
.tt-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.tt-hero-name { font-size: 15px; font-weight: 700; color: var(--primary-text-color); display: flex; align-items: center; gap: 6px; min-width: 0; }
.tt-hero-name span.lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-hero-sw { width: 12px; height: 12px; border-radius: 50%; flex: none; border: 1px solid rgba(255,255,255,.35); }
.tt-hero-sub { font-size: 10.5px; color: var(--secondary-text-color); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-hero-gauge { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.tt-hero-bar { flex: 1; height: 5px; border-radius: 99px; background: var(--divider-color); overflow: hidden; }
.tt-hero-bar > i { display: block; height: 100%; border-radius: 99px; transition: width .2s; }
.tt-hero-w { font-size: 11.5px; font-weight: 700; color: var(--primary-text-color); white-space: nowrap; }
.tt-panel-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; padding: 0 !important; border: none !important; }
.tt-b-dark { font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; display: inline-flex; align-items: center; gap: 3px; }
.tt-b-loc  { background: rgba(56,189,248,.16); color: #7dd3fc; border: 1px solid rgba(56,189,248,.35); }
.tt-b-ams  { background: rgba(16,185,129,.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,.4); }
.tt-b-ref  { background: rgba(16,185,129,.16); color: #6ee7b7; border: 1px solid rgba(16,185,129,.35); }
.tt-b-plus { background: linear-gradient(135deg,#f59e0b,#d97706); color: #111827; }
.tt-b-base { background: #e2e8f0; color: #0f172a; }
.tt-b-twin { background: rgba(99,102,241,.22); color: #c7d2fe; border: 1px solid rgba(99,102,241,.4); }

.tt-tab { display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
.tt-tab svg { width: 14px; height: 14px; flex: none; }

.tt-quick-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; margin: 4px 0 8px; }
.tt-qbtn {
  border: 1px solid var(--divider-color); background: var(--secondary-background-color);
  color: var(--primary-text-color); border-radius: 7px; padding: 6px 2px;
  font-size: 10.5px; font-weight: 700; cursor: pointer; transition: all .12s;
}
.tt-qbtn:hover { border-color: var(--tt-green); color: var(--tt-green); }

details.tt-tare-details {
  margin-top: 10px; background: var(--secondary-background-color);
  border: 1px solid var(--divider-color); border-radius: 10px; padding: 8px 10px;
}
details.tt-tare-details summary {
  cursor: pointer; font-size: 11.5px; font-weight: 600; color: var(--secondary-text-color);
  display: flex; justify-content: space-between; align-items: center; list-style: none;
}
details.tt-tare-details[open] summary { color: var(--primary-text-color); margin-bottom: 8px; }

.tt-kv-list { display: flex; flex-direction: column; gap: 5px; }
.tt-kv-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 9px; border-radius: 7px; background: var(--secondary-background-color); font-size: 11.5px;
}
.tt-kv-lbl { color: var(--secondary-text-color); white-space: nowrap; }
.tt-kv-val { display: inline-flex; align-items: center; gap: 6px; color: var(--primary-text-color); font-weight: 600; min-width: 0; }
.tt-kv-val span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tt-copy-btn {
  border: 1px solid var(--divider-color); background: var(--card-background-color);
  color: var(--secondary-text-color); border-radius: 5px; padding: 1px 6px; font-size: 10px; cursor: pointer; flex: none;
}
.tt-copy-btn:hover { border-color: var(--tt-green); color: var(--tt-green); }

.tt-loc-seg3 {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
  background: var(--secondary-background-color); padding: 4px;
  border-radius: 10px; border: 1px solid var(--divider-color);
}
.tt-loc-seg3 button {
  border: none; background: transparent; color: var(--secondary-text-color);
  padding: 7px 6px; border-radius: 7px; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: all .15s;
}
.tt-loc-seg3 button.active { background: var(--tt-green); color: #fff; }
.tt-loc-none-box {
  background: var(--secondary-background-color); border: 1px solid var(--divider-color);
  border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 10px;
  font-size: 12px; color: var(--secondary-text-color);
}

.tt-panel-head { flex-shrink:0; }
.tt-panel-scroll {
  flex:1; overflow-y:auto; overflow-x:hidden;
  overscroll-behavior:contain;
}
/* Image dans le panneau — sticky après le header */
.tt-panel-img-wrap {
  position:sticky; top:0; z-index:1;
  background:var(--secondary-background-color);
  flex-shrink:0;
}
.tt-panel-infobar { padding: 10px 12px 4px; }
.tt-panel-name { font-size: 16px; font-weight: 500; color: var(--primary-text-color); }
.tt-panel-meta { font-size: 11px; color: var(--secondary-text-color); margin-top: 2px; }
.tt-panel-tags {
  display: flex; flex-wrap: wrap; gap: 4px; padding: 0;
  background: none; margin-top: 7px; position: relative; z-index: 2;
}
.tt-panel-split { border-top: 1px solid var(--divider-color); border-bottom: 1px solid var(--divider-color); }
.tt-section-label { font-size: 10px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .05em; margin-bottom: 8px; }

/* ── Onglets panneau ── */
.tt-tabs { display:flex; border-bottom:1px solid var(--divider-color); flex-shrink:0; }
.tt-tab {
  flex:1; padding:10px 12px; font-size:12px; font-weight:500;
  color:var(--secondary-text-color); cursor:pointer; text-align:center;
  border-bottom:2px solid transparent; transition:all .15s;
}
.tt-tab:hover { color:var(--primary-text-color); }
.tt-tab.active { color:var(--tt-green); border-bottom-color:var(--tt-green); }
.tt-tab-content { display:none; flex:1; overflow-y:auto; overflow-x:hidden; }
.tt-tab-content.active { display:flex; flex-direction:column; }

/* ── Toggle vue ── */
.tt-view-toggle { display:flex; gap:4px; flex-shrink:0; }
.tt-view-btn {
  height:36px; padding:0 10px; border-radius:8px; border:1px solid var(--divider-color);
  background:transparent; color:var(--secondary-text-color); cursor:pointer;
  display:flex; align-items:center; gap:5px; font-size:12px; transition:all .12s;
}
.tt-view-btn:hover  { border-color:var(--tt-green); color:var(--tt-green); }
.tt-view-btn.active { background:var(--tt-green); color:#fff; border-color:var(--tt-green); }
.tt-view-btn svg    { width:14px; height:14px; }

/* ── Table ── */
.tt-table-wrap { padding:8px 16px 16px; overflow-x:auto; }
table.tt-table {
  width:100%; border-collapse:collapse; font-size:13.5px;
  border-radius:12px; overflow:hidden;
}
table.tt-table th {
  text-align:left; padding:11px 12px; font-size:11px; font-weight:700;
  color:var(--secondary-text-color); text-transform:uppercase; letter-spacing:.07em;
  border-bottom:1px solid var(--divider-color); cursor:pointer; white-space:nowrap;
  user-select:none; background:var(--secondary-background-color);
}
table.tt-table th:hover { color:#f59e0b; }
table.tt-table th .tt-sort-icon { display:inline-block; margin-left:4px; opacity:.45; font-size:10px; }
table.tt-table th.sorted { color:var(--primary-text-color); }
table.tt-table th.sorted .tt-sort-icon { opacity:1; color:#f59e0b; }
table.tt-table td {
  padding:11px 12px; border-bottom:1px solid var(--divider-color);
  color:var(--primary-text-color); vertical-align:middle; white-space:nowrap;
}
table.tt-table tr:last-child td { border-bottom:none; }
table.tt-table tbody tr:hover td { background:color-mix(in srgb,var(--secondary-background-color) 85%,transparent); cursor:pointer; }
table.tt-table tr.selected td { background:color-mix(in srgb,var(--tt-green) 10%,transparent); }
table.tt-table tr.low-stock .tt-tw-val { color:var(--tt-red); font-weight:700; }
.tt-thumb-box {
  position:relative; width:50px; height:50px; border-radius:10px; overflow:hidden;
  background:var(--secondary-background-color); border:1px solid var(--divider-color); flex:none;
}
.tt-table-img { width:100%; height:100%; object-fit:cover; display:block; }
.tt-table-color { width:100%; height:100%; display:block; }
.tt-thumb-dot {
  position:absolute; width:16px; height:16px; border-radius:50%;
  display:flex; align-items:center; justify-content:center; font-size:9px; font-weight:800; color:#fff;
  box-shadow:0 1px 4px rgba(0,0,0,.45);
}
.tt-thumb-dot.tl { top:3px; left:3px; background:#10b981; }
.tt-thumb-dot.bl { bottom:3px; left:3px; background:#3b82f6; }
.tt-thumb-dot.br { bottom:3px; right:3px; background:#f59e0b; color:#111827; }
.tt-thumb-td {
  position:absolute; bottom:3px; left:3px; font-size:8.5px; font-weight:800;
  padding:1px 5px; border-radius:5px; background:rgba(15,23,42,.88); color:#f8fafc;
}
.tt-pill-plus {
  display:inline-block; padding:4px 12px; border-radius:999px; font-size:11.5px; font-weight:700;
  background:linear-gradient(135deg,#f59e0b,#eab308); color:#111827;
}
.tt-pill-base {
  display:inline-block; padding:4px 12px; border-radius:999px; font-size:11.5px; font-weight:700;
  background:#e2e8f0; color:#0f172a;
}
.tt-tw-val { font-weight:600; font-size:13.5px; }
.tt-table-bar { height:5px; border-radius:999px; background:rgba(255,255,255,.12); margin-top:5px; width:74px; }
.tt-table-bar-fill { height:100%; border-radius:999px; }

/* ══ v5 — Motion & polish ═══════════════════════════════════════════════
   Couche finale : surcharge les règles précédentes (même spécificité,
   déclarée plus tard). Courbes « expo out » pour les entrées, « standard »
   pour les états, et tout est coupé si l'utilisateur réduit les animations. */
:host {
  --tt-ease-out: cubic-bezier(.16, 1, .3, 1);
  --tt-ease-std: cubic-bezier(.2, 0, 0, 1);
  --tt-ease-in:  cubic-bezier(.4, 0, 1, 1);
  --tt-dur-1: 140ms;
  --tt-dur-2: 240ms;
  --tt-dur-3: 420ms;
  --tt-radius: 14px;
  --tt-shadow-1: 0 1px 2px rgba(0,0,0,.06), 0 1px 1px rgba(0,0,0,.04);
  --tt-shadow-2: 0 10px 28px -12px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.08);
  --tt-focus: 0 0 0 3px color-mix(in srgb, var(--tt-green) 35%, transparent);
}

/* Toolbar & champs */
.tt-search, .tt-btn-refresh, .tt-view-btn, .tt-filter, .tt-w-input, .tt-tare-input, .tt-loc-sel {
  transition: border-color var(--tt-dur-1) var(--tt-ease-std), background-color var(--tt-dur-1) var(--tt-ease-std),
              color var(--tt-dur-1) var(--tt-ease-std), box-shadow var(--tt-dur-2) var(--tt-ease-std),
              transform var(--tt-dur-1) var(--tt-ease-std);
}
.tt-search:focus { box-shadow: var(--tt-focus); }
.tt-btn-refresh:active, .tt-view-btn:active, .tt-filter:active, .tt-btn-save:active,
.tt-btn-ams:active, .tt-qr-btn:active { transform: scale(.96); }
.tt-filter.active { box-shadow: 0 4px 12px -6px color-mix(in srgb, var(--tt-green) 70%, transparent); }

/* Cartes bobines : entrée en cascade + élévation au survol */
.tt-grid { gap: 12px; }
.tt-spool {
  border-radius: var(--tt-radius);
  box-shadow: var(--tt-shadow-1);
  transition: transform var(--tt-dur-2) var(--tt-ease-out), box-shadow var(--tt-dur-2) var(--tt-ease-out),
              border-color var(--tt-dur-1) var(--tt-ease-std);
  will-change: transform;
}
.tt-spool.tt-enter { animation: tt-rise var(--tt-dur-3) var(--tt-ease-out) both; animation-delay: calc(var(--i, 0) * 22ms); }
.tt-spool:hover { transform: translateY(-3px); box-shadow: var(--tt-shadow-2); }
.tt-spool:active { transform: translateY(-1px) scale(.985); transition-duration: var(--tt-dur-1); }
.tt-spool-img { transition: transform var(--tt-dur-3) var(--tt-ease-out); }
.tt-spool:hover .tt-spool-img { transform: scale(1.05); }
.tt-bar, .tt-w-bar, .tt-table-bar { overflow: hidden; }
.tt-bar-fill, .tt-w-bar-fill, .tt-table-bar-fill {
  transition: width 700ms var(--tt-ease-out), background-color var(--tt-dur-2) var(--tt-ease-std);
  transform-origin: left; animation: tt-grow 800ms var(--tt-ease-out) both;
}
.tt-spool.low-stock .tt-spool-weight { color: var(--tt-red); }

/* Overlay flouté en fondu (plus de display:none brutal) */
.tt-overlay {
  display: block; opacity: 0; visibility: hidden; pointer-events: none;
  background: rgba(8, 12, 18, .38);
  backdrop-filter: blur(0px); -webkit-backdrop-filter: blur(0px);
  transition: opacity var(--tt-dur-3) var(--tt-ease-out), backdrop-filter var(--tt-dur-3) var(--tt-ease-out),
              visibility 0s linear var(--tt-dur-3);
}
.tt-overlay.open {
  opacity: 1; visibility: visible; pointer-events: auto;
  backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px);
  transition: opacity var(--tt-dur-3) var(--tt-ease-out), backdrop-filter var(--tt-dur-3) var(--tt-ease-out), visibility 0s;
}

/* Panneau latéral : glisse + contenu en cascade */
.tt-panel {
  transform: translateX(104%);
  transition: transform 460ms var(--tt-ease-out), box-shadow 460ms var(--tt-ease-out);
  box-shadow: none; border-radius: 18px 0 0 18px;
}
.tt-panel.open { transform: translateX(0); box-shadow: -18px 0 48px -18px rgba(0,0,0,.45); }
.tt-panel.open > * { animation: tt-fade-up var(--tt-dur-3) var(--tt-ease-out) both; }
.tt-panel.open > *:nth-child(2) { animation-delay: 40ms; }
.tt-panel.open > *:nth-child(3) { animation-delay: 80ms; }
.tt-panel.open > *:nth-child(4) { animation-delay: 120ms; }
.tt-panel.open > *:nth-child(n+5) { animation-delay: 160ms; }
@media (max-width: 700px) {
  .tt-panel { border-radius: 0; transform: translateY(100%); }
  .tt-panel.open { transform: translateY(0); }
}
.tt-panel-close { transition: background-color var(--tt-dur-1) var(--tt-ease-std), transform var(--tt-dur-2) var(--tt-ease-out); }
.tt-panel-close:hover { transform: rotate(90deg); }

/* Onglets : soulignement animé + fondu du contenu */
.tt-tab { position: relative; border-bottom-color: transparent !important; transition: color var(--tt-dur-1) var(--tt-ease-std); }
.tt-tab::after {
  content: ""; position: absolute; left: 18%; right: 18%; bottom: -1px; height: 2px; border-radius: 2px;
  background: var(--tt-green); transform: scaleX(0); transition: transform var(--tt-dur-2) var(--tt-ease-out);
}
.tt-tab.active::after { transform: scaleX(1); }
.tt-tab-content.active { animation: tt-fade-up var(--tt-dur-2) var(--tt-ease-out) both; }

/* Modale d'appairage */
.tt-qr-overlay {
  display: flex; opacity: 0; visibility: hidden; pointer-events: none;
  backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px);
  transition: opacity var(--tt-dur-2) var(--tt-ease-out), visibility 0s linear var(--tt-dur-2);
}
.tt-qr-overlay.open { opacity: 1; visibility: visible; pointer-events: auto; transition: opacity var(--tt-dur-2) var(--tt-ease-out), visibility 0s; }
.tt-qr-modal { border-radius: 20px; transform: translateY(14px) scale(.97); transition: transform var(--tt-dur-3) var(--tt-ease-out); }
.tt-qr-overlay.open .tt-qr-modal { transform: none; }
.tt-qr-note { font-size: 11px; line-height: 1.6; color: var(--secondary-text-color); margin-top: 10px; }
.tt-qr-note strong { color: var(--primary-text-color); }
.tt-qr-btn { margin-top: 10px; transition: opacity var(--tt-dur-1), transform var(--tt-dur-1) var(--tt-ease-std); }
.tt-qr-result.tt-reveal { animation: tt-pop var(--tt-dur-3) var(--tt-ease-out) both; }
#tt-qr-container { width: min(260px, 70vw); padding: 14px; box-shadow: var(--tt-shadow-2); transition: filter var(--tt-dur-3), opacity var(--tt-dur-3); }
#tt-qr-container svg { display: block; width: 100%; height: auto; }
#tt-qr-container.expired { filter: blur(6px) grayscale(1); opacity: .45; }
.tt-qr-code-txt { font: 11px/1.4 ui-monospace, monospace; color: var(--secondary-text-color); background: var(--card-background-color);
  border: 1px dashed var(--divider-color); border-radius: 8px; padding: 6px 10px; cursor: pointer; word-break: break-all; max-width: 100%; }
.tt-qr-code-txt:hover { color: var(--primary-text-color); border-color: var(--tt-green); }
.tt-qr-timer { font-size: 12px; font-variant-numeric: tabular-nums; color: var(--secondary-text-color); }
.tt-qr-steps { font-size: 12px; line-height: 1.8; padding-left: 18px; color: var(--primary-text-color); align-self: stretch; }
.tt-dev-list { display: flex; flex-direction: column; gap: 6px; }
.tt-dev-empty { font-size: 12px; color: var(--secondary-text-color); padding: 4px 0; }
.tt-dev-row {
  display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px;
  background: var(--card-background-color); animation: tt-fade-up var(--tt-dur-2) var(--tt-ease-out) both;
  transition: opacity var(--tt-dur-2), transform var(--tt-dur-2) var(--tt-ease-in);
}
.tt-dev-row.tt-leave { opacity: 0; transform: translateX(16px); }
.tt-dev-ico { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center;
  background: color-mix(in srgb, var(--tt-green) 14%, transparent); color: var(--tt-green); flex-shrink: 0; }
.tt-dev-txt { flex: 1; min-width: 0; }
.tt-dev-name { font-size: 13px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-dev-meta { font-size: 11px; color: var(--secondary-text-color); }
.tt-dev-revoke {
  height: 30px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--divider-color);
  background: transparent; color: var(--secondary-text-color); font-size: 11px; cursor: pointer;
  transition: all var(--tt-dur-1) var(--tt-ease-std);
}
.tt-dev-revoke:hover, .tt-dev-revoke.confirm { border-color: var(--tt-red); color: var(--tt-red); }
.tt-dev-revoke.confirm { background: color-mix(in srgb, var(--tt-red) 10%, transparent); }

/* Toasts */
.tt-toasts { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 400;
  display: flex; flex-direction: column; gap: 8px; align-items: center; pointer-events: none; }
.tt-toast {
  max-width: min(420px, 92vw); padding: 10px 16px; border-radius: 12px; font-size: 13px; line-height: 1.4;
  color: #fff; background: #1f2630; box-shadow: var(--tt-shadow-2);
  animation: tt-toast-in var(--tt-dur-3) var(--tt-ease-out) both;
  transition: opacity var(--tt-dur-2), transform var(--tt-dur-2) var(--tt-ease-in);
}
.tt-toast-ok  { background: #127a5b; }
.tt-toast-err { background: #b3261e; }
.tt-toast.out { opacity: 0; transform: translateY(8px); }

/* Accessibilité : focus visible au clavier, cibles tactiles */
button:focus-visible, input:focus-visible, select:focus-visible, .tt-spool:focus-visible, .tt-tab:focus-visible {
  outline: none; box-shadow: var(--tt-focus);
}
@media (pointer: coarse) {
  .tt-filter { padding: 8px 14px; font-size: 12px; }
  .tt-panel-close { width: 40px; height: 40px; }
  .tt-btn-refresh, .tt-view-btn { height: 44px; min-width: 44px; }
}

@keyframes tt-rise    { from { opacity: 0; transform: translateY(14px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes tt-fade-up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes tt-pop     { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: none; } }
@keyframes tt-grow    { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes tt-toast-in { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: none; } }

@media (prefers-reduced-motion: reduce) {
  *:not(.tt-alert-warn):not(.tt-alert-crit):not(.tt-env-pill),
  *:not(.tt-alert-warn):not(.tt-alert-crit)::before,
  *::after {
    /* iteration-count : sans lui, une animation infinite rejoue toutes les 1 ms (stroboscope) */
    animation-duration: 1ms !important; animation-delay: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important; scroll-behavior: auto !important;
  }
}

`;

class TigerTagCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass        = null;
    this._config      = {};
    this._selected    = null;
    this._search      = "";
    this._filter      = "Toutes";
    this._colorFilter = null;   // { mode: "hue", a, b } | { mode: "mono", a, b }
    this._rackDepths  = {};     // { rack_id: depthIndex }
    this._rackLayoutLocked = true; // disposition verrouillée par défaut
    this._rackBlockMode    = false; // mode blocage/déblocage des slots au clic
    this._rackOptsOpen     = false; // menu d'options rapide vue Racks
    this._rackResizeObs    = null;  // ResizeObserver pour reflow responsive du canvas
    this._lastRackCanvasW  = 0;
    this._uiLocal          = {};    // cache optimiste en attendant l'écho HA
    this._uiLastHaJson     = null;
    this._uiMigrated       = false;
    this._rackViewStyle    = (localStorage.getItem("tigertag_rack_style") === "photo") ? "photo" : "gauge";
    this._editWeight  = null;
    this._initialized = false;
    this._refreshing  = false;
    this._domGrid = this._domOverlay = this._domPanel = this._domFilters = null;
    this._viewMode       = 'grid';   // sera mis à jour par setConfig
    this._dataHash       = null;     // hash des données pour éviter les re-renders inutiles
    this._sortCol        = 'name';   // colonne de tri courante
    this._sortDir        = 1;        // 1=asc -1=desc
    this._domTable       = null;
    this._nfcUnsubscribe = null;     // unsubscribe du bus HA pour les événements NFC
  }

  /* ── Cycle de vie Web Component ──────────────────────────────────────── */

  connectedCallback() {
    // Échap ferme la modale, le menu options puis le panneau
    this._onKey = this._onKey || (e => {
      if (e.key !== "Escape") return;
      if (this._domQrOverlay?.classList.contains("open")) this._closeQrPopup();
      else if (this._rackOptsOpen) this._closeRackOpts();
      else if (this._selected) this._closePanel();
    });
    this._onDocClick = this._onDocClick || (e => {
      if (!this._rackOptsOpen) return;
      const wrap = this._domRackOptsHost?.querySelector(".tt-rk-opts-wrap");
      if (wrap && !e.composedPath().includes(wrap)) this._closeRackOpts();
    });
    window.addEventListener("keydown", this._onKey);
    document.addEventListener("click", this._onDocClick);
    // Souscrire aux événements NFC dès que la carte est dans le DOM.
    // Si _hass n'est pas encore là, _subscribeNfc() sera rappelé depuis set hass.
    this._subscribeNfc();
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._onKey);
    document.removeEventListener("click", this._onDocClick);
    this._rackResizeObs?.disconnect();
    this._rackResizeObs = null;
    clearInterval(this._qrTimer);
    // Libérer la souscription NFC quand la carte est retirée du DOM.
    this._unsubscribeNfc();
  }

  _subscribeNfc() {
    if (this._nfcUnsubscribe) return;           // déjà souscrit
    if (!this._hass?.connection) return;         // connexion HA pas encore disponible
    if (this._config.nfcSelection === false) return; // désactivé par config

    this._nfcUnsubscribe = this._hass.connection.subscribeEvents(
      (event) => this._onNfcScan(event),
      "tigertag_nfc_scan"
    ).catch(e => console.warn("[TigerTag] scan NFC :", e)); // refusé aux comptes non administrateurs
  }

  _unsubscribeNfc() {
    if (!this._nfcUnsubscribe) return;
    // subscribeEvents retourne une Promise<unsubscribe_fn>
    Promise.resolve(this._nfcUnsubscribe).then(unsub => {
      if (typeof unsub === "function") unsub();
    }).catch(() => {});
    this._nfcUnsubscribe = null;
  }

  _onNfcScan(event) {
    if (this._config.nfcSelection === false) return;
    // event.data.uid = UID hex (uppercase depuis Python / Firestore)
    const uid = (event?.data?.uid || "").toUpperCase();
    if (!uid) return;

    const spools = this._allSpools();
    // Chercher par uid principal ou twin_uid
    const spool = spools.find(s => s.uid.toUpperCase() === uid)
               || spools.find(s => s.twin_uid && s.twin_uid.toUpperCase() === uid);

    if (!spool) {
      this._toast(this._t("Bobine {uid} absente de l'inventaire TigerTag", { uid }), "info");
      return;
    }
    this._openPanel(spool);
  }

  /* ── Configuration ───────────────────────────────────────────────────── */

  setConfig(cfg) {
    const prevNfc = this._config?.nfcSelection;
    const tabs = cfg.tabs || {};
    this._config = {
      title:        cfg.title        || null,
      defaultView:  cfg.default_view || 'grid',
      panelMode:    cfg.panel_mode   || 'drawer',
      nfcSelection: cfg.nfc_selection !== false,
      showQr:       cfg.show_qr === true,
      showInfo:     tabs.info      !== false,
      showWeight:   tabs.weight    !== false,
      showLocation: tabs.location  !== false,
      defaultTab:   cfg.default_tab || 'info',
    };
    // Garantir que le defaultTab correspond à un onglet activé
    const enabled = ['info','weight','location'].filter(k => this._config['show' + k.charAt(0).toUpperCase() + k.slice(1)]);
    if (!enabled.includes(this._config.defaultTab)) this._config.defaultTab = enabled[0] || 'info';

    this._viewMode = this._config.defaultView;
    if (this._domPanel) {
      this._domPanel.classList.toggle("modal", this._config.panelMode === "modal");
    }

    if (prevNfc !== undefined && prevNfc !== this._config.nfcSelection) {
      if (this._config.nfcSelection) this._subscribeNfc();
      else this._unsubscribeNfc();
    }
  }

  static getConfigElement() {
    return document.createElement("tigertag-card-editor");
  }
  static getStubConfig() { return { type: "custom:tigertag-card" }; }

  _t(fr, vars) { return ttTranslate(DICT, this._hass, fr, vars); }

  set hass(hass) {
    this._hass = hass;
    // Langue changée dans HA : le DOM persistant est reconstruit
    const lang = ttLang(hass);
    if (this._initialized && lang !== this._lang) {
      this._rackResizeObs?.disconnect();
      this._rackResizeObs = null;
      clearInterval(this._qrTimer);
      this._selected = this._editWeight = this._dataHash = null;
      this._rackOptsOpen = false;
      this._initialized = false;
    }
    this._lang = lang;
    if (!this._initialized) { this._initDOM(); this._initialized = true; }

    // Souscrire aux événements NFC maintenant que la connexion HA est disponible
    // (peut arriver après connectedCallback si hass arrive plus tard)
    this._subscribeNfc();

    // Ne re-render la grille que si les données ont réellement changé.
    // HA appelle set hass très fréquemment (toutes les secondes) — sans ce
    // garde-fou, chaque update détruit et recrée le DOM, perdant le hover
    // et causant un clignotement permanent.
    this._syncUiSettingsFromHa();
    const hash = this._computeDataHash();
    // Pas de redessin pendant un glisser-déposer : il supprimerait la bobine tenue
    if (this._dataHash === null) {
      this._dataHash = hash;
      this._renderGrid();
    } else if (hash !== this._dataHash) {
      // Une action met à jour plusieurs capteurs à la suite : un seul redessin pour tous
      this._renderTimer ??= setTimeout(() => this._renderIfChanged(), 60);
    }

    if (this._selected) this._syncPanelWeight();
  }

  _renderIfChanged() {
    this._renderTimer = null;
    const hash = this._computeDataHash();
    if (hash === this._dataHash || !this.isConnected) return;
    // Seules les sondes ont bougé : la vue Racks met à jour ses pastilles sans se redessiner
    this._envOnly = this._dataHash !== null && hash.split("|env:")[0] === this._dataHash.split("|env:")[0];
    this._dataHash = hash;
    this._renderGrid();
    this._envOnly = false;
  }

  /** Reporte classes et pastilles de sondes de `fresh` sur `live` ; false si la structure diffère. */
  _patchEnv(live, fresh) {
    const sel = ".tt-rack-box, .tt-depth-shelf, .tt-depth-layer, .tt-rack-row, .tt-ams-unit, .tt-env-badges";
    const a = [...live.querySelectorAll(sel)], b = [...fresh.querySelectorAll(sel)];
    if (a.length !== b.length) return false;
    a.forEach((el, i) => {
      if (el.className !== b[i].className) el.className = b[i].className;
      if (el.matches(".tt-env-badges") && el.innerHTML !== b[i].innerHTML) el.innerHTML = b[i].innerHTML;
    });
    return true;
  }

  _computeDataHash() {
    if (!this._hass) return null;
    const states = this._hass.states;
    let h = "";
    for (const [id, s] of Object.entries(states)) {
      if (id.startsWith("sensor.tigertag_")) {
        // last_updated change même quand seuls les attributs (rack_id, level, position, ams) changent
        h += id + ":" + (s.last_updated || s.last_changed) + ":" + s.state + "|";
      }
    }
    // Slots AMS : la vue Racks dessine leur couleur et leur matière
    for (const t of this._getBambuTrayEntities()) {
      h += t.entity_id + ":" + t.state + ":" + t.attributes.color + ":" + t.attributes.type + "|";
    }
    // Inclure les racks ET leurs locked_slots dans le hash
    const racks = this._getRacks();
    h += "racks:" + Object.values(racks)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(r => JSON.stringify(r))
      .join(",");
    const ui = this._haUiSettings();
    if (ui) h += "|ui:" + JSON.stringify(ui);
    // Inclure les sondes température/humidité configurées sur les racks & imprimantes
    const envCfg = this._loadEnvConfig();
    const envIds = new Set();
    Object.values(envCfg).forEach(entry => {
      if (entry?.temp) envIds.add(entry.temp);
      if (entry?.hum)  envIds.add(entry.hum);
      Object.values(entry?.sub || {}).forEach(sub => {
        if (sub?.temp) envIds.add(sub.temp);
        if (sub?.hum)  envIds.add(sub.hum);
      });
    });
    envIds.forEach(eid => {
      const st = states[eid];
      if (st) h += "|env:" + eid + ":" + st.state;
    });
    return h;
  }

  /* ── Détection Bambu Lab ─────────────────────────────────────────────── */

  /**
   * Détecte tous les trays Bambu Lab dans hass.states
   * en cherchant les entités qui ont tag_uid + tray_uuid dans leurs attributs.
   * Fonctionne pour N imprimantes (P2S, X1C, A1...) et N AMS.
   */
  _getBambuTrayEntities() {
    if (!this._hass) return [];
    // Mots-clés qui indiquent un sensor virtuel (pas un emplacement physique)
    const VIRTUAL = ["actif", "active", "current", "now", "en_cours"];
    const trays = Object.values(this._hass.states).filter(e => {
      if (!e.entity_id.startsWith("sensor.")) return false;
      const a = e.attributes;
      // Signature unique d'un tray Bambu Lab (ha-bambulab)
      if (a.tag_uid === undefined || a.tray_uuid === undefined) return false;
      // Exclure les sensors virtuels (emplacement actif, current tray...)
      const eid   = e.entity_id.toLowerCase();
      const fname = (a.friendly_name || "").toLowerCase();
      if (VIRTUAL.some(k => eid.includes(k) || fname.includes(k))) return false;
      return true;
    });
    // Imprimante injoignable : HA retire les attributs, seul le registre reconnaît encore ses emplacements.
    // Ignoré si l'imprimante répond : ce serait un ancien AMS retiré.
    const online = new Set(trays.map(e => this._printerName(e.entity_id)));
    const offline = Object.values(this._hass.states).filter(e => {
      const reg = this._hass.entities?.[e.entity_id];
      return reg?.platform === "bambu_lab" && ["tray", "external_spool"].includes(reg.translation_key)
        && this._trayOffline(e.entity_id) && !online.has(this._printerName(e.entity_id));
    });
    return [...trays, ...offline];
  }

  _trayOffline(entityId) { return this._hass?.states[entityId]?.state === "unavailable"; }

  /** Refuse, avec un message, de charger une bobine dans une imprimante injoignable. */
  _refuseOffline(entityId) {
    if (!this._trayOffline(entityId)) return false;
    this._toast(this._t("Imprimante hors ligne : chargement impossible"), "err");
    return true;
  }

  /**
   * Extrait le nom de l'imprimante depuis l'entity_id.
   * Ex: "sensor.p2s_ams_1_emplacement_1" → "P2S"
   *     "sensor.x1c_bambu_ams_2_slot_3"  → "X1C Bambu"
   */
  _printerName(entityId) {
    // Tout ce qui est avant "_ams_" ou "_external"
    const m = entityId.match(/^sensor\.([^_]+(?:_[^_]+)*?)(?:_ams_|_external)/i);
    if (m) return m[1].replace(/_/g, " ").toUpperCase();
    return entityId.split(".")[1].split("_")[0].toUpperCase();
  }

  /** Noms Tiger Studio d'un slot ha-bambulab, sinon les mêmes repères tirés de l'entity_id. */
  _slotInfo(entityId) {
    const known = this._hass?.states["sensor.tigertag_statistiques"]?.attributes.printer_slots?.[entityId];
    if (known) return known;
    const ams = entityId.match(/ams_(\d+)/i), n = entityId.match(/(\d+)$/);
    const printer = this._printerName(entityId);
    const unit = ams ? `AMS ${ams[1]}` : "Ext.";
    const slot = ams && n ? String.fromCharCode(64 + Number(ams[1])) + n[1] : "";
    return { printer, unit, slot, label: [printer, unit, slot].filter(Boolean).join(" · ") };
  }

  /**
   * Construit la liste des options pour le sélecteur AMS,
   * regroupées par imprimante.
   * Retourne : [
   *   { value: "—",           label: "Pas dans un AMS", group: null },
   *   { value: "sensor.p2s_ams_1_emplacement_1", label: "AMS 1 — Emplacement 1", group: "P2S" },
   *   { value: "sensor.p2s_external_spool", label: "Bobine externe", group: "P2S" },
   *   ...
   * ]
   */
  _getBambuTrayOptions() {
    const trays = this._getBambuTrayEntities();
    const opts  = [{ value: "—", label: this._t("Pas dans un AMS"), group: null }];

    // Trier par entity_id pour un ordre stable
    trays.sort((a, b) => a.entity_id.localeCompare(b.entity_id));

    trays.forEach(e => {
      const printer = this._printerName(e.entity_id);
      const fname   = e.attributes.friendly_name || e.entity_id;
      // Raccourcir le friendly_name : enlever le préfixe imprimante si présent
      // "P2S AMS 1 Emplacement 1" → "AMS 1 — Emplacement 1"
      const short = fname
        .replace(new RegExp(`^${printer}\s*`, "i"), "")
        .replace(/emplacement\s+(\d+)/i, "Empl. $1")
        .replace(/slot\s+(\d+)/i,        "Slot $1")
        .replace(/tray\s+(\d+)/i,        "Tray $1")
        .replace(/external.*/i,          this._t("Bobine externe"))
        .replace(/\s+/g, " ").trim() || fname;

      // Indicateur visuel
      const tagUid = (e.attributes.tag_uid || "").replace(/0/g,"");
      const hasRfid = tagUid.length > 0;  // tag non vide = bobine avec puce
      const active  = e.attributes.active;
      // Chercher si une bobine TigerTag est assignée à ce tray
      const hasTiger = this._allSpools().some(s => s.ams_entity === e.entity_id);

      let icon  = "○";  // vide
      let extra = "";
      if (hasTiger) {
        const tiger = this._allSpools().find(s => s.ams_entity === e.entity_id);
        icon  = active ? "▶" : "●";
        extra = tiger ? ` (${this._esc(tiger.name)})` : "";
      } else if (hasRfid) {
        icon = "◉";  // puce Bambu native
      }

      opts.push({
        value:  e.entity_id,
        label:  `${icon} ${short}${extra}`,
        group:  printer,
        entity: e,
      });
    });

    return opts;
  }

  /* ── Lieux de stockage depuis le coordinator ─────────────────────────── */
  _getRacks() {
    // Retourne {rack_id: {id, name, level, position}} depuis le sensor stats
    if (!this._hass) return {};
    const stats = Object.values(this._hass.states)
      .find(e => e.entity_id === "sensor.tigertag_statistiques");
    return stats?.attributes?.racks || {};
  }

  // Noms des rangées / colonnes définis dans Studio (sinon A, B… et 1, 2…)
  _levelName(rack, i)    { return String(rack?.level_labels?.[i] || "").trim() || String.fromCharCode(65 + i); }
  _positionName(rack, i) { return String(rack?.position_labels?.[i] || "").trim() || String(i + 1); }

  // "A-1", "PLA-3" (·2 = deuxième en profondeur), comme slot_label() côté Python
  _slotCode(rack, l, p, d) { return `${this._levelName(rack, l)}-${this._positionName(rack, p)}${d ? "·" + (d + 1) : ""}`; }

  // "Atelier · PLA-3"
  _roomText(s) {
    const rack = this._getRacks()[s.rack_id];
    if (!rack || s.rack_level === null || s.rack_position === null) return s.rack_name;
    return `${s.rack_name} · ${this._slotCode(rack, s.rack_level, s.rack_position, s.rack_depth)}`;
  }

  // Imprimante où Studio déclare la bobine chargée
  _loadedTag(s) {
    const t = document.createElement("span");
    t.className = "tt-tag tt-tag-ams";
    t.textContent = "🖨 " + s.loaded_in;
    return t;
  }

  // Masterspools et autres supports publiés par le capteur statistiques
  _getContainers() {
    return this._hass?.states["sensor.tigertag_statistiques"]?.attributes?.containers || [];
  }

  _containerOptions(s) {
    const known = this._getContainers().some(c => c.id === s.container_id);
    return (known ? "" : `<option value="" selected>${this._t("— Choisir —")}</option>`) +
      this._getContainers().map(c =>
        `<option value="${this._esc(c.id)}"${c.id === s.container_id ? " selected" : ""}>${c.favorite ? "★ " : ""}${this._esc(c.name)} (${c.weight} g)</option>`
      ).join("");
  }

  _getRackName(rack_id) {
    if (!rack_id) return null;
    return this._getRacks()[rack_id]?.name || rack_id;
  }

  /* ── Init DOM ────────────────────────────────────────────────────────── */
  _initDOM() {
    const style = document.createElement("style");
    style.textContent = CSS;
    const root = document.createElement("div");
    root.className = "tt";

    // Toolbar
    const tb = document.createElement("div");
    tb.className = "tt-toolbar";
    if (this._config.title) {
      const t = document.createElement("span");
      t.className = "tt-title"; t.textContent = this._config.title;
      tb.appendChild(t);
    }
    const inp = document.createElement("input");
    inp.className = "tt-search"; inp.type = "text";
    inp.placeholder = this._t("Rechercher marque, matériau, couleur, UID…");
    inp.value = this._search;
    inp.addEventListener("input", e => { this._search = e.target.value; this._renderGrid(); });
    tb.appendChild(inp);

    // Bouton refresh
    const refreshBtn = document.createElement("button");
    refreshBtn.className = "tt-btn-refresh";
    refreshBtn.title = this._t("Rafraîchir l'inventaire");
    refreshBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`;
    refreshBtn.addEventListener("click", () => this._doRefresh(refreshBtn));
    tb.appendChild(refreshBtn);

    // Bouton QR code (config app NFC) — affiché selon config
    if (this._config.showQr) {
      const qrBtn = document.createElement("button");
      qrBtn.className = "tt-btn-refresh";
      qrBtn.title = this._t("Appairer l'app mobile TigerHome NFC");
      qrBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="5" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="16" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="5" y="16" width="3" height="3" fill="currentColor" stroke="none"/><path d="M14 14h3v3h-3zm3 0h3v3h-3zm0 3v3h-3m3 0h3v-3"/></svg>`;
      qrBtn.addEventListener("click", () => this._openQrPopup());
      tb.appendChild(qrBtn);
    }

    // Toggle Grille / Tableau / Racks
    const viewToggle = document.createElement("div");
    viewToggle.className = "tt-view-toggle";

    const setMode = (mode) => {
      this._viewMode = mode;
      btnGrid.classList.toggle("active", mode === "grid");
      btnTable.classList.toggle("active", mode === "table");
      btnRacks.classList.toggle("active", mode === "racks");
      this._renderGrid();
    };

    const btnGrid = document.createElement("button");
    btnGrid.className = "tt-view-btn" + (this._viewMode==='grid'?" active":"");
    btnGrid.title = this._t("Vue grille");
    btnGrid.innerHTML = `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="5" height="5" rx="1"/><rect x="8" y="1" width="5" height="5" rx="1"/><rect x="1" y="8" width="5" height="5" rx="1"/><rect x="8" y="8" width="5" height="5" rx="1"/></svg><span>${this._t("Grille")}</span>`;
    btnGrid.addEventListener("click", () => setMode("grid"));

    const btnTable = document.createElement("button");
    btnTable.className = "tt-view-btn" + (this._viewMode==='table'?" active":"");
    btnTable.title = this._t("Vue tableau");
    btnTable.innerHTML = `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="12" height="3" rx="1"/><rect x="1" y="6" width="12" height="3" rx="1"/><rect x="1" y="11" width="12" height="3" rx="1"/></svg><span>${this._t("Tableau")}</span>`;
    btnTable.addEventListener("click", () => setMode("table"));

    const btnRacks = document.createElement("button");
    btnRacks.className = "tt-view-btn" + (this._viewMode==='racks'?" active":"");
    btnRacks.title = this._t("Vue Racks");
    btnRacks.innerHTML = `<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1" y="1" width="12" height="12" rx="1.5"/><line x1="1" y1="5" x2="13" y2="5"/><line x1="1" y1="9" x2="13" y2="9"/><line x1="5" y1="1" x2="5" y2="13"/><line x1="9" y1="1" x2="9" y2="13"/></svg><span>${this._t("Racks")}</span>`;
    btnRacks.addEventListener("click", () => setMode("racks"));

    this._btnGrid  = btnGrid;
    this._btnTable = btnTable;
    this._btnRacks = btnRacks;
    viewToggle.appendChild(btnGrid);
    viewToggle.appendChild(btnTable);
    viewToggle.appendChild(btnRacks);
    tb.appendChild(viewToggle);
    root.appendChild(tb);

    // Barre spectre couleur linéaire HSL + zone glissable (façon Tiger Studio Manager)
    const colorWrap = document.createElement("div");
    colorWrap.className = "tt-color-bar-wrap";
    const hueBar = document.createElement("div");
    hueBar.className = "tt-color-bar";
    hueBar.title = this._t("Cliquer ou glisser pour choisir une zone de couleurs");
    hueBar.innerHTML = `<div class="tt-spec-dim"></div>`;
    const monoBar = document.createElement("div");
    monoBar.className = "tt-mono-bar";
    monoBar.title = this._t("Cliquer ou glisser pour choisir Blanc / Gris / Noir");
    monoBar.innerHTML = `<div class="tt-spec-dim"></div>`;
    const clearColor = document.createElement("button");
    clearColor.className = "tt-color-clear";
    clearColor.textContent = this._t("✕ Couleur");
    clearColor.style.display = "none";
    clearColor.addEventListener("click", () => {
      this._colorFilter = null;
      this._updateColorMarkers();
      this._renderGrid();
    });
    this._domHueBar = hueBar;
    this._domMonoBar = monoBar;
    this._domColorClear = clearColor;
    this._setupSpectrum(hueBar, "hue");
    this._setupSpectrum(monoBar, "mono");
    colorWrap.append(hueBar, monoBar, clearColor);
    root.appendChild(colorWrap);

    // Barre filtres (+ options rapides vue Racks alignées à droite au-dessus de la ligne)
    const filterBar = document.createElement("div");
    filterBar.className = "tt-filters-bar";
    this._domFilters = document.createElement("div");
    this._domFilters.className = "tt-filters";
    this._domRackOptsHost = document.createElement("div");
    this._domRackOptsHost.className = "tt-rk-actions";
    this._domRackOptsHost.style.display = "none";
    filterBar.append(this._domFilters, this._domRackOptsHost);
    root.appendChild(filterBar);

    // Grille
    const gw = document.createElement("div");
    gw.className = "tt-grid-wrap";
    this._domGrid = document.createElement("div");
    this._domGrid.className = "tt-grid";
    gw.appendChild(this._domGrid);
    root.appendChild(gw);

    // Table
    const tw = document.createElement("div");
    tw.className = "tt-table-wrap";
    tw.style.display = "none";
    this._domTable = tw;
    root.appendChild(tw);

    // Racks
    const rw = document.createElement("div");
    rw.className = "tt-racks-wrap";
    rw.style.display = "none";
    this._domRacks = rw;
    rw.addEventListener("dragstart", () => { this._dragging = true; });
    rw.addEventListener("dragend", () => {
      this._dragging = false;
      if (this._hass) this.hass = this._hass;   // rattrape les changements reçus pendant le geste
    });
    root.appendChild(rw);

    // Overlay
    this._domOverlay = document.createElement("div");
    this._domOverlay.className = "tt-overlay";
    this._domOverlay.addEventListener("click", () => this._closePanel());

    // Panneau détail bobine
    this._domPanel = document.createElement("div");
    this._domPanel.className = "tt-panel" + (this._config.panelMode === "modal" ? " modal" : "");

    this._amsState = { tray: null, profile: null, uid: null, spool: null };

    // Popup QR (initialisée vide, remplie à la demande)
    this._domQrOverlay = document.createElement("div");
    this._domQrOverlay.className = "tt-qr-overlay";
    this._domQrOverlay.addEventListener("click", e => {
      if (e.target === this._domQrOverlay) this._closeQrPopup();
    });

    // Tooltip flottant pour la vue Racks
    this._domTip = document.createElement("div");
    this._domTip.className = "tt-tip";

    // Modale de configuration des sondes Température / Humidité
    this._domEnvOverlay = document.createElement("div");
    this._domEnvOverlay.className = "tt-env-overlay";
    this._domEnvOverlay.addEventListener("click", e => {
      if (e.target === this._domEnvOverlay) this._domEnvOverlay.classList.remove("open");
    });

    this.shadowRoot.replaceChildren(style, root, this._domOverlay, this._domPanel, this._domQrOverlay, this._domTip, this._domEnvOverlay);
    this._buildFilters();
    this._updateColorMarkers();
  }

  _setupSpectrum(bar, mode) {
    let drag = null;
    const pctOf = e => {
      const r = bar.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - r.left) / (r.width || 1)));
    };
    bar.addEventListener("pointerdown", e => {
      const p = pctOf(e);
      if (e.target.classList.contains("l")) drag = { kind: "l" };
      else if (e.target.classList.contains("r")) drag = { kind: "r" };
      else if (e.target.classList.contains("tt-spec-zone")) drag = { kind: "move", start: p, a0: this._colorFilter.a, b0: this._colorFilter.b };
      else {
        drag = { kind: "new", start: p };
        this._colorFilter = { mode, a: Math.max(0, p - 0.06), b: Math.min(1, p + 0.06) };
        this._updateColorMarkers();
        this._renderGrid();
      }
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", e => {
      if (!drag) return;
      const p = pctOf(e);
      if (drag.kind === "new") {
        const a = Math.min(drag.start, p), b = Math.max(drag.start, p);
        this._colorFilter = {
          mode,
          a: b - a < 0.03 ? Math.max(0, p - 0.06) : a,
          b: b - a < 0.03 ? Math.min(1, p + 0.06) : b,
        };
      } else if (drag.kind === "l") {
        this._colorFilter.a = Math.min(p, this._colorFilter.b - 0.04);
      } else if (drag.kind === "r") {
        this._colorFilter.b = Math.max(p, this._colorFilter.a + 0.04);
      } else if (drag.kind === "move") {
        const w = drag.b0 - drag.a0;
        const a = Math.max(0, Math.min(1 - w, drag.a0 + (p - drag.start)));
        this._colorFilter.a = a;
        this._colorFilter.b = a + w;
      }
      this._updateColorMarkers();
      this._renderGrid();
    });
    bar.addEventListener("pointerup", () => { drag = null; });
    bar.addEventListener("pointercancel", () => { drag = null; });
  }

  _updateColorMarkers() {
    if (!this._domHueBar || !this._domMonoBar) return;
    const cf = this._colorFilter;
    this._domColorClear.style.display = cf ? "" : "none";
    for (const [bar, mode] of [[this._domHueBar, "hue"], [this._domMonoBar, "mono"]]) {
      bar.querySelectorAll(".tt-spec-zone").forEach(n => n.remove());
      const active = Boolean(cf && cf.mode === mode);
      bar.classList.toggle("has-zone", active);
      if (active) {
        const z = document.createElement("div");
        z.className = "tt-spec-zone";
        z.style.left = (cf.a * 100) + "%";
        z.style.width = ((cf.b - cf.a) * 100) + "%";
        z.innerHTML = `<span class="tt-spec-handle l"></span><span class="tt-spec-handle r"></span>`;
        bar.appendChild(z);
      }
    }
  }

  _favoriteProducts() {
    const list = this._hass?.states["sensor.tigertag_favoris"]?.attributes?.products || [];
    return new Set(list.map(x => String(x || "").toLowerCase()));
  }

  _isFavorite(s, favSet) {
    if (!favSet || !favSet.size) return false;
    const full = [s.brand, s.material, s.name].filter(Boolean).join(" ").toLowerCase();
    return favSet.has(full);
  }

  _hexToHsl(hex) {
    const clean = String(hex || "").trim().replace(/^#/, "").slice(0, 6);
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  _matchesColor(s) {
    const cf = this._colorFilter;
    if (!cf) return true;
    const candidates = [s.color_hex, s.color_hex2, s.color_hex3, ...(s.color_list || [])].filter(Boolean);
    return candidates.some(hex => {
      const hsl = this._hexToHsl(hex);
      if (!hsl) return false;
      if (cf.mode === "mono") {
        const lMax = (1 - cf.a) * 100;
        const lMin = (1 - cf.b) * 100;
        return hsl.s <= 22 && hsl.l >= lMin - 4 && hsl.l <= lMax + 4;
      }
      if (hsl.s < 16 || hsl.l < 8 || hsl.l > 95) return false;
      const hMin = cf.a * 360, hMax = cf.b * 360;
      return hsl.h >= hMin && hsl.h <= hMax;
    });
  }

  _buildFilters() {
    const racks   = this._getRacks();
    const rackNames = Object.values(racks).sort((a,b) => a.order - b.order).map(r => r.name);
    const hasFavs = this._favoriteProducts().size > 0;
    const filters = ["Toutes", ...(hasFavs ? ["★ Favoris"] : []), "Dans un AMS", "Non placées", "Stock faible", ...rackNames];
    this._domFilters.innerHTML = "";
    filters.forEach(f => {
      const b = document.createElement("button");
      b.className = "tt-filter" + (f === this._filter ? " active" : "");
      b.dataset.f = f;
      b.textContent = rackNames.includes(f) ? f : this._t(f);
      b.addEventListener("click", () => {
        this._filter = f;
        this._domFilters.querySelectorAll(".tt-filter").forEach(el =>
          el.classList.toggle("active", el.dataset.f === f));
        this._renderGrid();
      });
      this._domFilters.appendChild(b);
    });
  }

  /* ── Refresh ─────────────────────────────────────────────────────────── */
  async _doRefresh(btn) {
    if (this._refreshing || !this._hass) return;
    this._refreshing = true;
    btn.classList.add("spinning");
    try {
      await this._hass.callService("tigertag", "refresh", {});
    } catch(e) { this._fail("refresh", e); }
    finally {
      setTimeout(() => { this._refreshing = false; btn.classList.remove("spinning"); }, 1500);
    }
  }

  /* ── Appairage de l'app mobile TigerHome NFC ──────────────────────────── */
  // Sécurité : plus aucun token Home Assistant n'est saisi, stocké dans le
  // navigateur ni mis dans un QR. HA génère un code à usage unique (10 min)
  // que l'app échange contre un jeton d'appareil limité et révocable.
  async _openQrPopup() {
    if (!this._domQrOverlay) return;
    const isAdmin = !!this._hass?.user?.is_admin;
    const closeSvg = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><line x1="2" y1="2" x2="12" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="2" x2="2" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

    const modal = document.createElement("div");
    modal.className = "tt-qr-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", this._t("Appairer un téléphone"));
    modal.innerHTML = `
      <div class="tt-qr-head">
        <div class="tt-qr-head-title">${this._t("Appairer l'app TigerHome NFC")}</div>
        <button class="tt-panel-close" data-act="close" aria-label="${this._t("Fermer")}">${closeSvg}</button>
      </div>
      <div class="tt-qr-body">
        ${isAdmin ? `
        <div class="tt-qr-section">
          <div class="tt-qr-section-title">${this._t("Nouvel appareil")}</div>
          <div class="tt-qr-field">
            <label for="tt-pair-name">${this._t("Nom du téléphone")}</label>
            <input id="tt-pair-name" class="tt-qr-token-input" maxlength="48" autocomplete="off" placeholder="${this._t("ex. Téléphone atelier")}"/>
          </div>
          <button class="tt-qr-btn" data-act="gen">${this._t("Générer le QR d'appairage")}</button>
          <div class="tt-qr-note">${this._t("Le QR contient un code <strong>à usage unique valable 10 minutes</strong>, jamais ton token Home Assistant. Le téléphone reçoit un accès limité à TigerTag (inventaire, scan, poids), révocable ci-dessous.")}</div>
          <div class="tt-qr-warn" id="tt-qr-urlwarn" hidden></div>
        </div>
        <div class="tt-qr-section tt-qr-result" id="tt-qr-result" hidden>
          <div class="tt-qr-code-wrap">
            <div id="tt-qr-container" role="img" aria-label="${this._t("QR code d'appairage")}"></div>
            <div class="tt-qr-timer" id="tt-qr-timer"></div>
            <button class="tt-qr-code-txt" id="tt-qr-code-txt" type="button" title="${this._t("Copier le code (saisie manuelle dans l'app)")}"></button>
            <ol class="tt-qr-steps">
              <li>${this._t("Ouvre <strong>TigerHome NFC</strong> sur le téléphone")}</li>
              <li>${this._t("Touche <strong>Scanner le QR d'appairage</strong>")}</li>
              <li>${this._t("Vise ce code — l'appareil apparaît dans la liste")}</li>
            </ol>
          </div>
        </div>
        <div class="tt-qr-section">
          <div class="tt-qr-section-title">${this._t("Appareils appairés")}</div>
          <div class="tt-dev-list" id="tt-dev-list"><div class="tt-dev-empty">${this._t("Chargement…")}</div></div>
        </div>` : `
        <div class="tt-qr-section">
          <div class="tt-qr-note">${this._t("Seul un administrateur Home Assistant peut appairer ou révoquer un téléphone.")}</div>
        </div>`}
      </div>`;

    this._domQrOverlay.replaceChildren(modal);
    this._domQrOverlay.classList.add("open");
    modal.querySelector('[data-act="close"]').addEventListener("click", () => this._closeQrPopup());
    if (!isAdmin) return;

    const nameInput = modal.querySelector("#tt-pair-name");
    const genBtn    = modal.querySelector('[data-act="gen"]');
    genBtn.addEventListener("click", () => this._generatePairing(modal, nameInput.value.trim(), genBtn));
    nameInput.addEventListener("keydown", e => { if (e.key === "Enter") genBtn.click(); });
    setTimeout(() => nameInput.focus(), 60);
    this._refreshDevices(modal);
  }

  _closeQrPopup() {
    clearInterval(this._qrTimer);
    this._qrTimer = null;
    if (this._domQrOverlay) this._domQrOverlay.classList.remove("open");
  }

  async _generatePairing(modal, name, btn) {
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = this._t("Génération…");
    try {
      const r = await this._hass.callWS({ type: "tigertag/mobile/pair_start", name });
      const warn = modal.querySelector("#tt-qr-urlwarn");
      const issues = [];
      if (!r.local && !r.remote) issues.push(this._t("Aucune URL Home Assistant n'est définie (Paramètres → Système → Réseau)."));
      if (r.remote && !r.remote.startsWith("https://")) issues.push(this._t("L'URL distante n'est pas en HTTPS : l'app l'ignorera hors du réseau local."));
      warn.textContent = issues.join(" ");
      warn.hidden = !issues.length;

      const payload = JSON.stringify({ v: 2, t: "tigertag-pair", code: r.code, local: r.local, remote: r.remote, home: r.home });
      const { default: qrcode } = await import("/tigertag_static/qrcode.mjs");
      const qr = qrcode(0, "M");
      qr.addData(payload);
      qr.make();
      const box = modal.querySelector("#tt-qr-container");
      box.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
      box.classList.remove("expired");
      const codeBtn = modal.querySelector("#tt-qr-code-txt");
      codeBtn.textContent = r.code;
      codeBtn.onclick = () => navigator.clipboard?.writeText(r.code).then(() => this._toast(this._t("Code copié"), "ok"));

      const result = modal.querySelector("#tt-qr-result");
      result.hidden = false;
      result.classList.remove("tt-reveal"); void result.offsetWidth; result.classList.add("tt-reveal");
      result.scrollIntoView({ behavior: "smooth", block: "nearest" });

      const timer = modal.querySelector("#tt-qr-timer");
      clearInterval(this._qrTimer);
      const tick = () => {
        const left = Math.max(0, r.expires - Math.floor(Date.now() / 1000));
        if (left <= 0) {
          clearInterval(this._qrTimer);
          box.classList.add("expired");
          timer.textContent = this._t("Code expiré — génère un nouveau QR");
          return;
        }
        timer.textContent = this._t("Expire dans {t}", { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` });
        if (left % 5 === 0) this._refreshDevices(modal);
      };
      tick();
      this._qrTimer = setInterval(tick, 1000);
    } catch (e) {
      this._fail(this._t("Appairage"), e);
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  async _refreshDevices(modal) {
    const list = modal.querySelector("#tt-dev-list");
    if (!list) return;
    let devices = [];
    try {
      devices = (await this._hass.callWS({ type: "tigertag/mobile/devices" })).devices || [];
    } catch (e) {
      list.innerHTML = `<div class="tt-dev-empty">${this._t("Liste indisponible")}</div>`;
      return;
    }
    const sig = JSON.stringify(devices);
    if (list.dataset.sig === sig) return;
    list.dataset.sig = sig;
    if (!devices.length) {
      list.innerHTML = `<div class="tt-dev-empty">${this._t("Aucun téléphone appairé")}</div>`;
      return;
    }
    list.replaceChildren(...devices.map(d => {
      const row = document.createElement("div");
      row.className = "tt-dev-row";
      const seen = d.last_seen ? this._relTime(Math.floor(new Date(d.last_seen).getTime() / 1000)) : "—";
      row.innerHTML = `
        <div class="tt-dev-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="11" y1="18" x2="13" y2="18" stroke-linecap="round"/></svg></div>
        <div class="tt-dev-txt"><div class="tt-dev-name"></div><div class="tt-dev-meta">${this._t("Vu il y a {t}", { t: this._esc(seen) })}</div></div>
        <button class="tt-dev-revoke" type="button">${this._t("Révoquer")}</button>`;
      row.querySelector(".tt-dev-name").textContent = d.name || this._t("Téléphone");
      const btn = row.querySelector(".tt-dev-revoke");
      btn.addEventListener("click", async () => {
        if (!btn.classList.contains("confirm")) {
          btn.classList.add("confirm");
          btn.textContent = this._t("Confirmer ?");
          setTimeout(() => { btn.classList.remove("confirm"); btn.textContent = this._t("Révoquer"); }, 3500);
          return;
        }
        btn.disabled = true;
        try {
          await this._hass.callWS({ type: "tigertag/mobile/revoke", device_id: d.id });
          row.classList.add("tt-leave");
          setTimeout(() => { list.dataset.sig = ""; this._refreshDevices(modal); }, 260);
          this._toast(this._t("{name} révoqué", { name: d.name || this._t("Téléphone") }), "ok");
        } catch (e) {
          btn.disabled = false;
          this._fail(this._t("Révocation"), e);
        }
      });
      return row;
    }));
  }

  /* ── Retours utilisateur ─────────────────────────────────────────────── */
  _toast(message, kind = "info") {
    if (!this.shadowRoot) return;
    let host = this.shadowRoot.querySelector(".tt-toasts");
    if (!host) {
      host = document.createElement("div");
      host.className = "tt-toasts";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      this.shadowRoot.appendChild(host);
    }
    const t = document.createElement("div");
    t.className = `tt-toast tt-toast-${kind}`;
    t.textContent = message;
    host.appendChild(t);
    setTimeout(() => t.classList.add("out"), 3600);
    setTimeout(() => t.remove(), 4000);
  }

  _fail(context, err) {
    console.error(`[TigerTagCard] ${context}:`, err);
    const msg = err?.message || err?.error?.message || String(err || this._t("erreur inconnue"));
    this._toast(this._t("{context} : {msg}", { context, msg }), "err");
  }

  /* ── Données ─────────────────────────────────────────────────────────── */
  _allSpools() {
    if (!this._hass) return [];
    return Object.values(this._hass.states)
      .filter(e => e.entity_id.startsWith("sensor.tigertag_") && e.attributes.uid)
      .map(e => this._normalize(e));
  }

  _normalize(e) {
    const a = e.attributes;
    const tare = a.container_weight_effective ?? a.container_weight_custom ?? a.container_weight ?? 0;
    return {
      entity_id:    e.entity_id,
      uid:          String(a.uid || ""),
      name:         a.color_name || a.product_name || a.friendly_name || e.entity_id,
      brand:        a.brand || "",
      material:     a.material || "",
      series:       a.series || "",
      color_hex:    a.color_hex || "#888888",
      img_url:      (a.img_url && a.img_url !== "--") ? a.img_url : null,
      color_list:   a.online_color_list || [],
      color_type:   a.online_color_type || "",
      color_hex2:   a.color_hex2 || null,
      color_hex3:   a.color_hex3 || null,
      aspect1:      a.aspect1 || "",
      aspect2:      a.aspect2 || "",
      is_plus:      !!a.is_plus,
      has_twin:     !!a.has_twin,
      twin_uid:     a.twin_uid || null,
      weight:       parseFloat(e.state) || 0,
      capacity:     parseFloat(a.capacity_gr) || 1000,
      tare:         parseFloat(tare) || 0,
      tare_official:parseFloat(a.container_weight) || 0,
      tare_custom:  a.container_weight_custom != null ? parseFloat(a.container_weight_custom) : null,
      // Firebase prioritaire : rack_id et ams_entity sont mutuellement exclusifs
      // Si rack_id présent dans Firestore → la bobine N'est PAS dans un AMS
      ams_entity:   (a.rack_id ? null : (a.ams_location || null)),
      rack_id:              a.rack_id || null,
      rack_name:            a.rack_id ? (this._getRacks()[a.rack_id]?.name || a.rack_id) : null,
      rack_level:           a.rack_level ?? null,
      rack_position:        a.rack_position ?? null,
      rack_depth:           a.rack_depth ?? 0,
      loaded_in:            a.loaded_in || null,
      loaded_from:          a.loaded_from || null,
      mismatch:             a.slot_mismatch || null,
      container_id:         a.container_id || null,
      rack_level_count:     a.rack_id ? (this._getRacks()[a.rack_id]?.level_count ?? null) : null,
      rack_position_count:  a.rack_id ? (this._getRacks()[a.rack_id]?.position_count ?? null) : null,
      rack_order:           a.rack_id ? (this._getRacks()[a.rack_id]?.order ?? null) : null,
      nozzle_min:   a.nozzle_temp_min || null,
      nozzle_max:   a.nozzle_temp_max || null,
      bed_min:      a.bed_temp_min || null,
      bed_max:      a.bed_temp_max || null,
      dry_temp:     a.dry_temp || null,
      dry_time:     a.dry_time_hours || null,
      link_msds:    a.link_msds || null,
      link_tds:     a.link_tds || null,
      link_rohs:    a.link_rohs || null,
      link_reach:   a.link_reach || null,
      link_food:    a.link_food || null,
      link_youtube: a.link_youtube || null,
      is_refill:    !!a.is_refill,
      is_recycled:  !!a.is_recycled,
      td:           a.td ?? null,
      rack_slot:    a.rack_slot || null,
      sku:          a.sku || null,
      barcode:      a.barcode || null,
      diameter:     a.diameter || null,
      // Profil filament Bambu sauvegardé
      bambu_profile_idx: a.bambu_profile_idx || null,
      // updated_at = date ISO (écritures HA), last_update = epoch ms (apps TigerTag).
      // La plus récente des deux, en secondes pour _relTime.
      last_update:  Math.round(Math.max(Date.parse(a.updated_at) || 0, a.last_update || 0) / 1000) || null,
    };
  }

  _deduplicated(spools) {
    const uids = new Set(spools.map(s => s.uid));
    const hidden = new Set();
    spools.forEach(s => {
      if (s.has_twin && s.twin_uid && uids.has(s.twin_uid) && !hidden.has(s.uid))
        hidden.add(s.twin_uid);
    });
    return spools.filter(s => !hidden.has(s.uid));
  }

  _filtered() {
    const all = this._deduplicated(this._allSpools());
    const q   = this._search.toLowerCase();
    const f   = this._filter;
    const thr = this._lowThreshold();
    const favSet = this._favoriteProducts();
    const filtered = all.filter(s => {
      const mq = !q || s.name.toLowerCase().includes(q) || s.brand.toLowerCase().includes(q)
               || s.material.toLowerCase().includes(q)  || s.uid.toLowerCase().includes(q);
      const mf = f === "Toutes"
        || (f === "★ Favoris"    && this._isFavorite(s, favSet))
        || (f === "Dans un AMS"  && s.ams_entity)
        || (f === "Non placées"  && !s.ams_entity && !s.rack_id)
        || (f === "Stock faible" && s.weight < thr && s.weight >= 0)
        || s.rack_name === f;
      return mq && mf && this._matchesColor(s);
    });

    // Tri spécifique par filtre :
    if (f === "Dans un AMS") {
      // Tri par entity_id du tray → T1, T2, T3, T4 dans l'ordre naturel
      filtered.sort((a, b) => {
        const ea = a.ams_entity || "";
        const eb = b.ams_entity || "";
        // Extraire le numéro de tray en fin d'entity_id (ex: _1, _2…)
        const na = parseInt((ea.match(/(\d+)$/) || [])[1] ?? "0");
        const nb = parseInt((eb.match(/(\d+)$/) || [])[1] ?? "0");
        if (ea !== eb) {
          if (na !== nb) return na - nb;
          return ea.localeCompare(eb);
        }
        return a.name.localeCompare(b.name);
      });
    } else if (f !== "Toutes" && f !== "Non placées" && f !== "Stock faible") {
      // Rack sélectionné : Niveau 0 pos 0, 1, 2… puis Niveau 1 pos 0, 1, 2… etc.
      filtered.sort((a, b) => {
        const la = a.rack_level    ?? 999;
        const lb = b.rack_level    ?? 999;
        const pa = a.rack_position ?? 999;
        const pb = b.rack_position ?? 999;
        if (la !== lb) return la - lb;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name);
      });
    }

    return filtered;
  }

  /* ── Rendu (grille ou tableau selon le mode) ──────────────────────── */
  _mismatchText(s) {
    return this._t("{slot} : Tiger Studio y place {name} ({material}), l'imprimante voit {seen}.", {
      slot: this._slotInfo(s.ams_entity).label, name: s.name, material: s.material, seen: s.mismatch.material,
    });
  }

  // Bobines en stock de la matière vue : même couleur d'abord ; rien à proposer, rien d'affiché
  _suggestionsHtml(list) {
    if (!list?.length) return "";
    const chips = list.map(x => `<button type="button" class="${x.match ? "match" : ""}" data-uid="${this._esc(x.uid)}">`
      + `<i style="background:${this._esc(x.color)}"></i>${this._esc(`${x.name} · ${x.material} · ${Math.round(x.weight ?? 0)} g`)}`
      + (x.match ? "" : ` <em>${this._esc(this._t("autre couleur"))}</em>`) + "</button>").join("");
    return `<div class="tt-mismatch-sugg">${this._esc(this._t("En stock :"))} ${chips}</div>`;
  }

  // Bobines que l'imprimante voit autrement : Studio décompterait le filament sur la mauvaise
  _renderMismatch() {
    const anchor = this._domGrid.parentElement;
    this._domWarn?.remove();
    this._domWarn = null;
    const wrong = this._allSpools().filter(s => s.mismatch && s.ams_entity);
    const seen = new Set();
    const lines = wrong.filter(s => !seen.has(s.ams_entity) && seen.add(s.ams_entity));
    if (!lines.length) return;
    this._domWarn = document.createElement("div");
    this._domWarn.className = "tt-mismatch-banner";
    this._domWarn.setAttribute("role", "alert");
    this._domWarn.innerHTML = `<b>⚠ ${this._esc(this._t("Bobine incohérente"))}</b>` + lines.map(s =>
      `<span><i style="background:${this._esc(s.mismatch.color || "transparent")}"></i>${this._esc(this._mismatchText(s))}</span>`
      + this._suggestionsHtml(s.mismatch.suggestions)).join("");
    this._domWarn.querySelectorAll("button[data-uid]").forEach(b => b.addEventListener("click", () => {
      const spool = this._allSpools().find(x => x.uid === b.dataset.uid);
      if (spool) this._openPanel(spool);
    }));
    anchor.before(this._domWarn);
  }

  _renderGrid() {
    if (!this._domGrid) return;
    // Un redessin pendant un glisser-déposer supprimerait l'élément tenu, et son `dragend` avec
    if (this._dragging) { this._dataHash = ""; return; }
    this._buildFilters();
    this._renderMismatch();
    const spools = this._filtered();
    const thr    = this._lowThreshold();

    if (this._viewMode === 'table') {
      this._domGrid.parentElement.style.display = "none";
      this._domTable.style.display = "";
      this._domRacks.style.display = "none";
      if (this._domRackOptsHost) this._domRackOptsHost.style.display = "none";
      this._rackOptsOpen = false;
      this._renderTable(spools, thr);
      return;
    }

    if (this._viewMode === 'racks') {
      this._domGrid.parentElement.style.display = "none";
      this._domTable.style.display = "none";
      this._domRacks.style.display = "";
      if (this._domRackOptsHost) this._domRackOptsHost.style.display = "";
      this._renderRacksView(spools);
      return;
    }

    this._domGrid.parentElement.style.display = "";
    this._domTable.style.display = "none";
    this._domRacks.style.display = "none";
    if (this._domRackOptsHost) this._domRackOptsHost.style.display = "none";
    this._rackOptsOpen = false;

    if (!spools.length) {
      this._domGrid.innerHTML = `<div class="tt-empty">${this._t("Aucune bobine trouvée")}</div>`;
      return;
    }

    // Mise à jour différentielle : on ne recrée une carte que si son uid
    // ou son état a changé. Cela préserve le hover et évite le clignotement.
    const existing = new Map();
    for (const el of this._domGrid.children) {
      const uid = el.dataset.uid;
      if (uid) existing.set(uid, el);
    }

    const newUids = new Set(spools.map(s => s.uid));

    // Supprimer les cartes dont la bobine n'est plus dans la liste filtrée
    for (const [uid, el] of existing) {
      if (!newUids.has(uid)) { this._domGrid.removeChild(el); existing.delete(uid); }
    }

    // Insérer ou mettre à jour chaque carte dans le bon ordre
    spools.forEach((s, idx) => {
      const cardHash = s.uid + ":" + s.weight + ":" + (s.rack_id||"") + ":" + (s.rack_level??"") + ":" + (s.rack_position??"") + ":" + (s.ams_entity||"");
      const el = existing.get(s.uid);
      if (!el) {
        // Nouvelle bobine → créer la carte
        const newEl = this._spoolCard(s, thr);
        newEl.dataset.uid      = s.uid;
        newEl.dataset.cardHash = cardHash;
        newEl.classList.add("tt-enter");
        newEl.style.setProperty("--i", Math.min(idx, 20));
        const ref = this._domGrid.children[idx];
        if (ref) this._domGrid.insertBefore(newEl, ref);
        else      this._domGrid.appendChild(newEl);
      } else {
        // Carte existante → repositionner si nécessaire, mettre à jour si contenu changé
        const ref = this._domGrid.children[idx];
        if (ref !== el) this._domGrid.insertBefore(el, ref || null);
        if (el.dataset.cardHash !== cardHash) {
          // Contenu changé : remplacer uniquement cette carte
          const newEl = this._spoolCard(s, thr);
          newEl.dataset.uid      = s.uid;
          newEl.dataset.cardHash = cardHash;
          this._domGrid.replaceChild(newEl, el);
        }
      }
    });
  }

  /* ── Vue Racks Studio+ (3D Escalier + Imprimantes + Drag & Drop libre) ── */
  _haUiSettings() {
    const ui = this._hass?.states?.["sensor.tigertag_statistiques"]?.attributes?.ui_settings;
    return (ui && typeof ui === "object") ? ui : null;
  }

  _syncUiSettingsFromHa() {
    const ui = this._haUiSettings();
    if (!ui) return;
    const json = JSON.stringify(ui);
    if (json !== this._uiLastHaJson) {
      this._uiLastHaJson = json;
      this._uiLocal = {};
      if (ui.rack_style === "photo" || ui.rack_style === "gauge") this._rackViewStyle = ui.rack_style;
    }
    // Migration unique localStorage → HA si le stockage HA n'a pas encore ces clés
    if (!this._uiMigrated) {
      this._uiMigrated = true;
      const patch = {};
      try {
        const l = JSON.parse(localStorage.getItem("tigertag_rack_layout_v1") || "{}");
        if (!ui.rack_layout && l && Object.keys(l).length) patch.rack_layout = l;
      } catch {}
      try {
        const e = JSON.parse(localStorage.getItem("tigertag_env_sensors_v1") || "{}");
        if (!ui.env_sensors && e && Object.keys(e).length) patch.env_sensors = e;
      } catch {}
      try {
        const p = JSON.parse(localStorage.getItem("tigertag_rack_prefs_v1") || "{}");
        if (!ui.rack_prefs && p && Object.keys(p).length) patch.rack_prefs = p;
      } catch {}
      const st = localStorage.getItem("tigertag_rack_style");
      if (!ui.rack_style && (st === "photo" || st === "gauge")) patch.rack_style = st;
      if (Object.keys(patch).length) this._persistUiSettings(patch);
    }
  }

  _persistUiSettings(patch) {
    Object.assign(this._uiLocal, patch);
    if (this._hass) {
      this._hass.callService("tigertag", "save_ui_settings", patch).catch(() => {});
    }
  }

  _loadRackLayout() {
    const src = this._uiLocal.rack_layout ?? this._haUiSettings()?.rack_layout;
    if (src && typeof src === "object") return JSON.parse(JSON.stringify(src));
    try { return JSON.parse(localStorage.getItem("tigertag_rack_layout_v1") || "{}"); }
    catch { return {}; }
  }
  _saveRackLayout(layout) {
    const copy = JSON.parse(JSON.stringify(layout || {}));
    try { localStorage.setItem("tigertag_rack_layout_v1", JSON.stringify(copy)); } catch {}
    this._persistUiSettings({ rack_layout: copy });
  }

  _loadRackPrefs() {
    const defStats = { racks: true, occupied: true, free: true, locked: true, ams: true, unplaced: true };
    let raw = this._uiLocal.rack_prefs ?? this._haUiSettings()?.rack_prefs;
    if (!raw || typeof raw !== "object") {
      try { raw = JSON.parse(localStorage.getItem("tigertag_rack_prefs_v1") || "{}"); }
      catch { raw = {}; }
    }
    const pos = ["top", "bottom", "left", "right"].includes(raw.unplacedPos) ? raw.unplacedPos : "bottom";
    return {
      unplacedPos: pos,
      showStats: raw.showStats !== false,
      stats: { ...defStats, ...(raw.stats && typeof raw.stats === "object" ? raw.stats : {}) },
    };
  }
  _saveRackPrefs(prefs) {
    const copy = JSON.parse(JSON.stringify(prefs || {}));
    try { localStorage.setItem("tigertag_rack_prefs_v1", JSON.stringify(copy)); } catch {}
    this._persistUiSettings({ rack_prefs: copy });
  }
  _closeRackOpts() {
    this._rackOptsOpen = false;
    this._domRackOptsHost?.querySelector(".tt-rk-opts-menu")?.classList.remove("open");
    this._domRackOptsHost?.querySelector(".tt-rk-opts-btn")?.classList.remove("open");
  }

  _loadEnvConfig() {
    const src = this._uiLocal.env_sensors ?? this._haUiSettings()?.env_sensors;
    if (src && typeof src === "object") return JSON.parse(JSON.stringify(src));
    try { return JSON.parse(localStorage.getItem("tigertag_env_sensors_v1") || "{}"); }
    catch { return {}; }
  }
  _saveEnvConfig(cfg) {
    const copy = JSON.parse(JSON.stringify(cfg || {}));
    try { localStorage.setItem("tigertag_env_sensors_v1", JSON.stringify(copy)); } catch {}
    this._persistUiSettings({ env_sensors: copy });
  }

  _haEnvEntities(kind) {
    if (!this._hass) return [];
    return Object.values(this._hass.states)
      .filter(s => {
        if (!s.entity_id.startsWith("sensor.")) return false;
        const dc = s.attributes?.device_class || "";
        const u  = s.attributes?.unit_of_measurement || "";
        if (kind === "temp") return dc === "temperature" || u === "°C" || u === "°F";
        return dc === "humidity" || (u === "%" && /humid|hygro|rh\b/i.test(s.entity_id + " " + (s.attributes?.friendly_name || "")));
      })
      .sort((a, b) => (a.attributes?.friendly_name || a.entity_id).localeCompare(b.attributes?.friendly_name || b.entity_id));
  }

  _evalEnv(cfg) {
    if (!cfg || !this._hass) return { level: "ok", html: "" };
    const tWarn = Number(cfg.tWarn ?? 30), tCrit = Number(cfg.tCrit ?? 40);
    const hWarn = Number(cfg.hWarn ?? 45), hCrit = Number(cfg.hCrit ?? 55);
    let level = "ok";
    const bump = (lvl) => { if (lvl === "crit" || (lvl === "warn" && level === "ok")) level = lvl; };
    const pills = [];

    if (cfg.temp && this._hass.states[cfg.temp]) {
      const st = this._hass.states[cfg.temp];
      const v = parseFloat(st.state);
      if (!isNaN(v)) {
        const cls = v >= tCrit ? "crit" : v >= tWarn ? "warn" : "";
        if (cls) bump(cls);
        const unit = st.attributes?.unit_of_measurement || "°C";
        pills.push(`<span class="tt-env-pill ${cls}" title="${this._esc(st.attributes?.friendly_name || cfg.temp)}">🌡️ ${v.toFixed(1)}${this._esc(unit)}</span>`);
      }
    }
    if (cfg.hum && this._hass.states[cfg.hum]) {
      const st = this._hass.states[cfg.hum];
      const v = parseFloat(st.state);
      if (!isNaN(v)) {
        const cls = v >= hCrit ? "crit" : v >= hWarn ? "warn" : "";
        if (cls) bump(cls);
        pills.push(`<span class="tt-env-pill ${cls}" title="${this._esc(st.attributes?.friendly_name || cfg.hum)}">💧 ${Math.round(v)}%</span>`);
      }
    }
    const fxCls = (lvl, fx) => {
      if (lvl !== "crit" && lvl !== "warn") return "";
      const base = lvl === "crit" ? " tt-alert-crit" : " tt-alert-warn";
      return base + (fx === "blink" ? " fx-blink" : fx === "subtle" ? " fx-subtle" : "");
    };
    return { level, effect: cfg.effect || "pulse", cls: fxCls(level, cfg.effect || "pulse"), html: pills.length ? `<span class="tt-env-badges">${pills.join("")}</span>` : "" };
  }

  _openEnvModal(boxKey, boxTitle, subGroups) {
    const allCfg = this._loadEnvConfig();
    const layout = this._loadRackLayout();
    const cur = allCfg[boxKey] || { temp: "", hum: "", tWarn: 30, tCrit: 40, hWarn: 45, hCrit: 55, effect: "pulse", sub: {} };
    let chosenColor = layout[boxKey]?.color || "";
    const studioColor = boxKey.startsWith("rack_") && this._getRacks()[boxKey.slice(5)]?.color;
    const temps = this._haEnvEntities("temp");
    const hums  = this._haEnvEntities("hum");
    const opts = (list, selected) =>
      `<option value="">${this._t("— Aucune —")}</option>` + list.map(s =>
        `<option value="${this._esc(s.entity_id)}"${s.entity_id === selected ? " selected" : ""}>${this._esc(s.attributes?.friendly_name || s.entity_id)} (${this._esc(s.state)}${this._esc(s.attributes?.unit_of_measurement || "")})</option>`
      ).join("");

    const PRESETS = [
      "#10b981", "#06b6d4", "#38bdf8", "#3b82f6", "#6366f1", "#a855f7",
      "#ec4899", "#ef4444", "#f97316", "#f59e0b", "#84cc16", "#64748b",
    ];

    const renderGroup = (grp) => {
      if (!grp.items.length) return "";
      const activeCount = grp.items.filter(({ key }) => (cur.sub || {})[key]?.temp || (cur.sub || {})[key]?.hum).length;
      return `<details class="tt-env-details"${activeCount ? " open" : ""}>
        <summary><span>${this._esc(grp.title)}</span><span>${activeCount ? this._t("{n} active(s)", { n: activeCount }) + " " : ""}▾</span></summary>
        ${grp.items.map(({ key, label }) => {
          const sc = (cur.sub || {})[key] || {};
          return `<div class="tt-env-sub-item">
            <div style="font-size:11px;font-weight:700;margin-bottom:5px">${this._esc(label)}</div>
            <div class="tt-env-grid2">
              <label class="tt-env-field">${this._t("Température")}<select data-sub-temp="${this._esc(key)}">${opts(temps, sc.temp || "")}</select></label>
              <label class="tt-env-field">${this._t("Humidité")}<select data-sub-hum="${this._esc(key)}">${opts(hums, sc.hum || "")}</select></label>
            </div>
          </div>`;
        }).join("")}
      </details>`;
    };

    const modal = document.createElement("div");
    modal.className = "tt-env-modal";
    modal.innerHTML = `
      <div class="tt-env-mhead">
        <h3>⚙️ ${this._t("Configurer — {name}", { name: this._esc(boxTitle) })}</h3>
        <button type="button" class="tt-panel-close" id="env-close">✕</button>
      </div>
      <div class="tt-env-sec">
        <div class="tt-env-sec-title">${this._t("Couleur de fond")}</div>
        ${studioColor ? `<div style="display:flex;align-items:center;gap:8px;font-size:12px"><i class="tt-env-swatch" style="background:${this._esc(studioColor)};cursor:default"></i>${this._t("Choisie dans Tiger Studio.")}</div>` : ""}
        <div${studioColor ? " hidden" : ""}><div class="tt-env-swatches">
          ${PRESETS.map(c => `<button type="button" class="tt-env-swatch${chosenColor.toLowerCase() === c ? " active" : ""}" data-sw="${c}" style="background:${c}" title="${c}"></button>`).join("")}
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap">
          <label class="tt-color-picker-btn">🎨 ${this._t("Couleur libre")} <span id="env-hex" style="opacity:.8">${this._esc(chosenColor || "")}</span><input type="color" id="env-color" value="${this._esc(chosenColor || "#10b981")}"></label>
          <button type="button" class="tt-rk-reset" id="env-color-clear" style="padding:4px 9px;font-size:11px">✕ ${this._t("Sans couleur")}</button>
        </div></div>
      </div>
      <div class="tt-env-sec">
        <div class="tt-env-sec-title">${this._t("Sonde globale ({name}) & Seuils", { name: this._esc(boxTitle) })}</div>
        <div class="tt-env-grid2">
          <label class="tt-env-field">${this._t("Température")}<select id="env-g-temp">${opts(temps, cur.temp)}</select></label>
          <label class="tt-env-field">${this._t("Humidité")}<select id="env-g-hum">${opts(hums, cur.hum)}</select></label>
        </div>
        <div class="tt-env-grid2">
          <label class="tt-env-field">${this._t("Température 🟠 Attention (°C)")}<input id="env-tw" type="number" min="-20" max="119" value="${cur.tWarn ?? 30}"></label>
          <label class="tt-env-field">${this._t("Humidité 🟠 Attention (%)")}<input id="env-hw" type="number" min="0" max="99" value="${cur.hWarn ?? 45}"></label>
        </div>
        <div class="tt-env-grid2">
          <label class="tt-env-field">${this._t("Température 🔴 Alerte (°C)")}<input id="env-tc" type="number" min="${(cur.tWarn ?? 30) + 1}" max="120" value="${Math.max((cur.tWarn ?? 30) + 1, cur.tCrit ?? 40)}"></label>
          <label class="tt-env-field">${this._t("Humidité 🔴 Alerte (%)")}<input id="env-hc" type="number" min="${(cur.hWarn ?? 45) + 1}" max="100" value="${Math.max((cur.hWarn ?? 45) + 1, cur.hCrit ?? 55)}"></label>
        </div>
        <label class="tt-env-field">${this._t("Effet visuel en cas d'alerte")}
          <select id="env-effect">
            <option value="pulse"${(cur.effect || "pulse") === "pulse" ? " selected" : ""}>${this._t("Fond qui respire + halo (recommandé)")}</option>
            <option value="blink"${cur.effect === "blink" ? " selected" : ""}>${this._t("Clignotement vif du fond")}</option>
            <option value="subtle"${cur.effect === "subtle" ? " selected" : ""}>${this._t("Halo fixe + pastille qui pulse")}</option>
          </select>
        </label>
      </div>
      ${subGroups.map(renderGroup).join("")}
      <div class="tt-env-mfoot">
        <button type="button" class="tt-rk-reset" id="env-hide" style="margin-right:auto" title="${this._t("Masquer de la vue Racks (réaffichable via 👁️ Afficher / Masquer)")}">🙈 ${this._t("Masquer")}</button>
        <button type="button" class="tt-rk-reset" id="env-cancel">${this._t("Annuler")}</button>
        <button type="button" class="tt-btn-save" id="env-save">${this._t("Enregistrer")}</button>
      </div>`;

    const colorInp = modal.querySelector("#env-color");
    const hexLbl   = modal.querySelector("#env-hex");
    const syncSwatches = () => {
      if (hexLbl) hexLbl.textContent = chosenColor || "";
      modal.querySelectorAll("[data-sw]").forEach(b => b.classList.toggle("active", b.dataset.sw.toLowerCase() === chosenColor.toLowerCase()));
    };
    colorInp.addEventListener("input", e => { chosenColor = e.target.value; syncSwatches(); });
    modal.querySelectorAll("[data-sw]").forEach(b => b.addEventListener("click", () => {
      chosenColor = b.dataset.sw;
      colorInp.value = chosenColor;
      syncSwatches();
    }));
    modal.querySelector("#env-color-clear").addEventListener("click", () => {
      chosenColor = "";
      syncSwatches();
    });

    // Empêcher Alerte <= Attention en temps réel
    const bindThresholdPair = (warnId, critId, maxVal) => {
      const wEl = modal.querySelector(warnId);
      const cEl = modal.querySelector(critId);
      const enforce = () => {
        const w = Number(wEl.value);
        if (isNaN(w)) return;
        const minCrit = Math.min(maxVal, w + 1);
        cEl.min = String(minCrit);
        if (Number(cEl.value) <= w) cEl.value = String(minCrit);
      };
      wEl.addEventListener("change", enforce);
      cEl.addEventListener("change", enforce);
    };
    bindThresholdPair("#env-hw", "#env-hc", 100);
    bindThresholdPair("#env-tw", "#env-tc", 120);

    modal.querySelector("#env-close").onclick = () => this._domEnvOverlay.classList.remove("open");
    modal.querySelector("#env-cancel").onclick = () => this._domEnvOverlay.classList.remove("open");
    modal.querySelector("#env-hide").onclick = () => {
      layout[boxKey] = { ...(layout[boxKey] || {}), hidden: true };
      this._saveRackLayout(layout);
      this._domEnvOverlay.classList.remove("open");
      this._dataHash = null;
      this._renderGrid();
      this._toast(this._t("{name} masqué (réaffichable via 👁️)", { name: boxTitle }), "ok");
    };
    modal.querySelector("#env-save").onclick = () => {
      const hWarn = Number(modal.querySelector("#env-hw").value || 45);
      const hCrit = Math.max(hWarn + 1, Number(modal.querySelector("#env-hc").value || 55));
      const tWarn = Number(modal.querySelector("#env-tw").value || 30);
      const tCrit = Math.max(tWarn + 1, Number(modal.querySelector("#env-tc").value || 40));
      const next = {
        temp: modal.querySelector("#env-g-temp").value,
        hum:  modal.querySelector("#env-g-hum").value,
        hWarn, hCrit, tWarn, tCrit,
        effect: modal.querySelector("#env-effect").value || "pulse",
        sub: {},
      };
      subGroups.forEach(grp => grp.items.forEach(({ key }) => {
        const st = modal.querySelector(`[data-sub-temp="${key}"]`)?.value || "";
        const sh = modal.querySelector(`[data-sub-hum="${key}"]`)?.value || "";
        if (st || sh) next.sub[key] = { temp: st, hum: sh };
      }));
      allCfg[boxKey] = next;
      this._saveEnvConfig(allCfg);

      if (chosenColor) {
        layout[boxKey] = { ...(layout[boxKey] || {}), color: chosenColor };
      } else if (layout[boxKey]) {
        delete layout[boxKey].color;
      }
      this._saveRackLayout(layout);

      this._domEnvOverlay.classList.remove("open");
      this._dataHash = null;
      this._renderGrid();
      this._toast(this._t("Configuration enregistrée"), "ok");
    };
    this._domEnvOverlay.replaceChildren(modal);
    this._domEnvOverlay.classList.add("open");
  }

  _openVisibilityModal(racks, printers) {
    const layout = this._loadRackLayout();
    const renderRow = (key, icon, name, sub) => {
      const visible = !layout[key]?.hidden;
      return `<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:9px;background:var(--secondary-background-color);border:1px solid var(--divider-color);cursor:pointer">
        <span style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700">
          <span>${icon}</span>
          <span>${this._esc(name)}${sub ? ` <small style="font-weight:500;color:var(--secondary-text-color)">${this._esc(sub)}</small>` : ""}</span>
        </span>
        <input type="checkbox" data-vis-key="${this._esc(key)}"${visible ? " checked" : ""} style="width:17px;height:17px;accent-color:var(--tt-green);cursor:pointer">
      </label>`;
    };

    const rackRows = racks.map(r => renderRow("rack_" + r.id, "📦", r.name, `${r.level_count || 0}×${r.position_count || 0}`)).join("");
    const printerRows = [...printers].map(([pName, p]) => renderRow("printer_" + pName, "🖨️", p.title, "")).join("");

    const modal = document.createElement("div");
    modal.className = "tt-env-modal";
    modal.style.maxWidth = "400px";
    modal.innerHTML = `
      <div class="tt-env-mhead">
        <h3>👁️ ${this._t("Afficher / Masquer")}</h3>
        <button type="button" class="tt-panel-close" id="vis-close">✕</button>
      </div>
      ${rackRows ? `<div class="tt-env-sec"><div class="tt-env-sec-title">${this._t("Racks de stockage")}</div>${rackRows}</div>` : ""}
      ${printerRows ? `<div class="tt-env-sec"><div class="tt-env-sec-title">${this._t("Imprimantes & AMS")}</div>${printerRows}</div>` : ""}
      <div class="tt-env-mfoot">
        <button type="button" class="tt-rk-reset" id="vis-all" style="margin-right:auto">${this._t("Tout afficher")}</button>
        <button type="button" class="tt-btn-save" id="vis-done">${this._t("Fermer")}</button>
      </div>`;

    const applyToggle = (key, checked) => {
      const cur = this._loadRackLayout();
      if (checked) {
        if (cur[key]) delete cur[key].hidden;
      } else {
        cur[key] = { ...(cur[key] || {}), hidden: true };
      }
      this._saveRackLayout(cur);
      this._dataHash = null;
      this._renderGrid();
    };
    modal.querySelectorAll("input[data-vis-key]").forEach(cb => {
      cb.addEventListener("change", () => applyToggle(cb.dataset.visKey, cb.checked));
    });
    modal.querySelector("#vis-all").onclick = () => {
      const cur = this._loadRackLayout();
      Object.keys(cur).forEach(k => { if (cur[k]) delete cur[k].hidden; });
      this._saveRackLayout(cur);
      modal.querySelectorAll("input[data-vis-key]").forEach(cb => { cb.checked = true; });
      this._dataHash = null;
      this._renderGrid();
    };
    const close = () => this._domEnvOverlay.classList.remove("open");
    modal.querySelector("#vis-close").onclick = close;
    modal.querySelector("#vis-done").onclick = close;

    this._domEnvOverlay.replaceChildren(modal);
    this._domEnvOverlay.classList.add("open");
  }

  _bindRackTip(el, s, slotCode = null) {
    const tip = this._domTip;
    if (!tip) return;
    const move = e => {
      tip.style.left = Math.min(window.innerWidth - 260, e.clientX + 14) + "px";
      tip.style.top  = Math.min(window.innerHeight - 130, e.clientY + 14) + "px";
    };
    el.addEventListener("mouseenter", e => {
      const pct = this._pct(s.weight, s.capacity);
      const bc  = this._barColor(s.weight, s.capacity);
      const col = s.color_hex || "#888888";
      const thumb = s.img_url
        ? `<img class="tt-tip-thumb" style="--tip-col:${this._esc(col)}" src="${this._esc(s.img_url)}" alt="">`
        : `<div class="tt-tip-thumb" style="--tip-col:${this._esc(col)};background:${this._colorBackground(s)}"></div>`;
      const code = slotCode || s.rack_slot || "";
      tip.innerHTML = `<div class="tt-tip-row">
        ${thumb}
        <div class="tt-tip-info">
          <div class="tt-tip-head">
            <div style="display:flex;align-items:center;gap:6px;min-width:0">
              <span class="tt-tip-sw" style="background:${this._colorBackground(s)}"></span>
              <div style="min-width:0">
                <div class="tt-tip-brand">${this._esc(s.brand || s.name)}</div>
                <div class="tt-tip-sub">${this._esc(s.material || "")}${s.name ? " · " + this._esc(s.name) : ""}</div>
              </div>
            </div>
            ${code ? `<span class="tt-tip-slot">${this._esc(code)}</span>` : ""}
          </div>
          <div class="tt-tip-meta"><span><b>${Math.round(s.weight)}</b> / ${s.capacity} g</span><span class="tt-tip-pct">${pct}%</span></div>
          <div class="tt-tip-bar"><i style="width:${pct}%;background:${bc}"></i></div>
        </div>
      </div>`;
      tip.classList.add("show");
      move(e);
    });
    el.addEventListener("mousemove", move);
    el.addEventListener("mouseleave", () => tip.classList.remove("show"));
  }

  async _toggleSlotLock(rackId, level, position, depth, code, currentlyLocked) {
    try {
      await this._hass.callService("tigertag", "toggle_rack_slot_lock", {
        rack_id: rackId, level, position, depth,
      });
      // Mise à jour optimiste immédiate avant même le push websocket HA
      const rack = this._getRacks()[rackId];
      if (rack) {
        const dc = Math.max(1, rack.depth_count || 1);
        let locked = (rack.locked_slots || []).map(x => [...x]);
        const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
        const k3 = [level, position, depth], k2 = [level, position];
        if (currentlyLocked) {
          if (locked.some(x => same(x, k2))) {
            locked = locked.filter(x => !same(x, k2));
            if (dc > 1) for (let d = 0; d < dc; d++) if (d !== depth) locked.push([level, position, d]);
          } else {
            locked = locked.filter(x => !same(x, k3));
          }
        } else {
          locked.push(dc > 1 ? k3 : k2);
        }
        rack.locked_slots = locked;
      }
      this._toast(currentlyLocked ? this._t("Slot {code} débloqué", { code }) : this._t("Slot {code} bloqué", { code }), "ok");
      this._dataHash = null;
      this._renderGrid();
    } catch (err) {
      this._fail(this._t("Modification du slot impossible"), err);
    }
  }

  async _dropSpoolToRack(uid, rackId, level, position, depth, occupant) {
    const all = this._allSpools();
    const moved = all.find(x => x.uid === uid);
    if (!moved) return;
    if (moved.rack_id === rackId && moved.rack_level === level && moved.rack_position === position && (moved.rack_depth || 0) === depth) return;
    const prevRack = moved.rack_id, prevLvl = moved.rack_level, prevPos = moved.rack_position, prevDep = moved.rack_depth || 0;
    try {
      await this._hass.callService("tigertag", "set_spool_rack", {
        uid: moved.uid, rack_id: rackId, level, position, depth,
      });
      // Échange automatique si le slot cible était occupé et que la bobine déplacée venait d'un rack
      if (occupant && occupant.uid !== moved.uid && prevRack != null && prevLvl != null && prevPos != null) {
        await this._hass.callService("tigertag", "set_spool_rack", {
          uid: occupant.uid, rack_id: prevRack, level: prevLvl, position: prevPos, depth: prevDep,
        });
        this._toast(this._t("Échange : {a} ↔ {b}", { a: moved.name, b: occupant.name }), "ok");
      } else {
        this._toast(this._t("{name} rangée", { name: moved.name }), "ok");
      }
      this._dataHash = null;
      this._renderGrid();
    } catch (err) {
      this._fail(this._t("Déplacement impossible"), err);
    }
  }

  async _dropSpoolToAms(uid, trayEntityId) {
    const spool = this._allSpools().find(x => x.uid === uid);
    if (!spool || this._refuseOffline(trayEntityId)) return;
    const pName = this._printerName(trayEntityId);
    this._amsState = { tray: trayEntityId, profile: null };

    const modal = document.createElement("div");
    modal.className = "tt-env-modal";
    modal.style.maxWidth = "420px";
    const thumb = spool.img_url
      ? `<img src="${this._esc(spool.img_url)}" alt="" style="width:46px;height:46px;border-radius:9px;object-fit:cover;background:#fff;border:2px solid ${this._esc(spool.color_hex || "var(--divider-color)")}">`
      : `<span style="width:46px;height:46px;border-radius:9px;display:inline-block;background:${this._colorBackground(spool)};border:2px solid var(--divider-color)"></span>`;
    modal.innerHTML = `
      <div class="tt-env-mhead">
        <h3>🖨️ ${this._esc(this._shortAmsName(trayEntityId))}</h3>
        <button type="button" class="tt-panel-close" id="ams-drop-close">✕</button>
      </div>
      <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:var(--secondary-background-color);border:1px solid var(--divider-color)">
        ${thumb}
        <div style="min-width:0;flex:1">
          <div style="font-weight:800;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${this._esc(spool.name)}</div>
          <div style="font-size:11.5px;color:var(--secondary-text-color)">${this._esc([spool.material, spool.brand].filter(Boolean).join(" · "))} · <strong>${Math.round(spool.weight || 0)} g</strong></div>
        </div>
      </div>
      <div class="tt-env-sec">
        <div class="tt-env-sec-title">${this._t("Profil filament Bambu")}</div>
        <div id="tt-profile-list" style="font-size:12px;color:var(--secondary-text-color)">${this._t("Chargement des profils…")}</div>
      </div>
      <div class="tt-env-mfoot">
        <button type="button" class="tt-rk-reset" id="ams-drop-cancel">${this._t("Annuler")}</button>
        <button type="button" class="tt-btn-save" id="ams-drop-save">${this._t("Assigner")}</button>
      </div>`;

    const close = () => this._domEnvOverlay.classList.remove("open");
    modal.querySelector("#ams-drop-close").onclick = close;
    modal.querySelector("#ams-drop-cancel").onclick = close;
    const saveBtn = modal.querySelector("#ams-drop-save");
    saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      saveBtn.textContent = this._t("Envoi…");
      try {
        const payload = { uid, tray_entity_id: trayEntityId };
        if (this._amsState?.profile?.tray_info_idx) {
          payload.tray_info_idx = this._amsState.profile.tray_info_idx;
          if (this._amsState.profile.name) payload.profile_name = this._amsState.profile.name;
        }
        await this._hass.callService("tigertag", "set_bambu_ams_filament", payload);
        close();
        this._toast(this._t("Bobine assignée à l'AMS"), "ok");
        this._dataHash = null;
        this._renderGrid();
      } catch (err) {
        saveBtn.disabled = false;
        saveBtn.textContent = this._t("Assigner");
        this._fail(this._t("Assignation AMS impossible"), err);
      }
    };

    this._domEnvOverlay.replaceChildren(modal);
    this._domEnvOverlay.classList.add("open");
    this._loadProfilesForPrinter(pName, spool, modal);
  }

  async _dropSpoolUnplaced(uid) {
    try {
      await this._hass.callService("tigertag", "set_spool_rack", { uid, rack_id: null });
      this._toast(this._t("Bobine retirée du rack"), "ok");
      this._dataHash = null;
      this._renderGrid();
    } catch (err) {
      this._fail(this._t("Retrait impossible"), err);
    }
  }

  _reflowRackCanvas(canvas, layout, { movingBox = null, movingPos = null, save = false } = {}) {
    const boxes = [...canvas.querySelectorAll(".tt-rack-box")];
    if (!boxes.length) return;
    const PAD = 12, GAP = 12;
    const availW = canvas.clientWidth || this._domRacks?.clientWidth || 960;
    this._lastRackCanvasW = availW;

    const overlaps = (ax, ay, aw, ah, b) =>
      ax < b.x + b.w + GAP && ax + aw + GAP > b.x &&
      ay < b.y + b.h + GAP && ay + ah + GAP > b.y;

    const items = boxes.map((box, idx) => {
      const key = box.dataset.boxKey;
      const saved = layout[key];
      const hasSaved = saved && typeof saved.x === "number" && typeof saved.y === "number";
      const isMoving = box === movingBox;
      return {
        box, key, idx, hasSaved, isMoving,
        w: box.offsetWidth || 240,
        h: box.offsetHeight || 120,
        prefX: isMoving && movingPos ? movingPos.x : (hasSaved ? saved.x : null),
        prefY: isMoving && movingPos ? movingPos.y : (hasSaved ? saved.y : null),
      };
    });

    // Boîte déplacée en priorité, puis ordre naturel haut → bas, gauche → droite
    items.sort((a, b) => {
      if (a.isMoving !== b.isMoving) return a.isMoving ? -1 : 1;
      if (a.hasSaved !== b.hasSaved) return a.hasSaved ? -1 : 1;
      if (a.hasSaved && b.hasSaved) return (a.prefY - b.prefY) || (a.prefX - b.prefX) || (a.idx - b.idx);
      return a.idx - b.idx;
    });

    const placed = [];
    const results = new Map();

    const findCompactSlot = (w, h, maxX) => {
      const ys = [...new Set([PAD, ...placed.map(r => r.y), ...placed.map(r => r.y + r.h + GAP)])].sort((a, b) => a - b);
      const xs = [...new Set([PAD, ...placed.map(r => r.x + r.w + GAP)])].filter(cx => cx <= maxX).sort((a, b) => a - b);
      for (const cy of ys) {
        for (const cx of xs) {
          if (!placed.some(r => overlaps(cx, cy, w, h, r))) return { x: cx, y: cy };
        }
      }
      const bottom = placed.reduce((m, r) => Math.max(m, r.y + r.h + GAP), PAD);
      return { x: PAD, y: bottom };
    };

    for (const it of items) {
      const maxX = Math.max(PAD, availW - it.w - PAD);
      let x, y;
      if (it.prefX !== null && it.prefY !== null && it.prefX <= maxX) {
        x = Math.max(PAD, it.prefX);
        y = Math.max(PAD, it.prefY);
        // Pousse verticalement tant qu'il y a chevauchement
        while (true) {
          const hit = placed.find(r => overlaps(x, y, it.w, it.h, r));
          if (!hit) break;
          y = hit.y + hit.h + GAP;
        }
      } else {
        ({ x, y } = findCompactSlot(it.w, it.h, maxX));
      }
      it.box.style.left = x + "px";
      it.box.style.top  = y + "px";
      placed.push({ x, y, w: it.w, h: it.h });
      results.set(it.key, { it, x, y, maxX });
    }

    const realBottom = placed.reduce((m, r) => Math.max(m, r.y + r.h + 24), 380);
    canvas.style.minHeight = realBottom + "px";

    if (save) {
      results.forEach(({ it, x, y, maxX }, key) => {
        // Sauvegarde la boîte déplacée, et uniquement les boîtes poussées dont la position d'origine tenait dans l'écran
        if (it.isMoving || (it.hasSaved && it.prefX <= maxX && (x !== it.prefX || y !== it.prefY))) {
          layout[key] = { ...(layout[key] || {}), x, y };
        }
      });
      this._saveRackLayout(layout);
    }
  }

  _makeMovableBox(box, boxKey, layout, canvas) {
    const handle = box.querySelector(".tt-drag-handle");
    if (!handle) return;
    let startX = 0, startY = 0, origX = 0, origY = 0, dragging = false;
    handle.addEventListener("pointerdown", e => {
      if (this._rackLayoutLocked) return;
      e.preventDefault(); e.stopPropagation();
      dragging = this._dragging = true;
      startX = e.clientX; startY = e.clientY;
      origX = parseFloat(box.style.left) || 0;
      origY = parseFloat(box.style.top) || 0;
      box.classList.add("dragging-box");
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", e => {
      if (!dragging) return;
      const PAD = 12, GAP = 12, SNAP = 10;
      const availW = canvas.clientWidth || 960;
      const bw = box.offsetWidth || 0, bh = box.offsetHeight || 0;
      const maxX = Math.max(PAD, availW - bw - PAD);
      let nx = Math.min(maxX, Math.max(PAD, Math.round((origX + e.clientX - startX) / 12) * 12));
      let ny = Math.max(PAD, Math.round((origY + e.clientY - startY) / 12) * 12);
      // Aimantage magnétique (écart exact de 12 px et alignement bords) par rapport aux autres boîtes
      for (const other of canvas.querySelectorAll(".tt-rack-box")) {
        if (other === box) continue;
        const ox = parseFloat(other.style.left) || 0, oy = parseFloat(other.style.top) || 0;
        const ow = other.offsetWidth || 0, oh = other.offsetHeight || 0;
        for (const tx of [ox, ox + ow + GAP, ox - bw - GAP]) {
          if (tx >= PAD && tx <= maxX && Math.abs(nx - tx) <= SNAP) { nx = tx; break; }
        }
        for (const ty of [oy, oy + oh + GAP, oy - bh - GAP]) {
          if (ty >= PAD && Math.abs(ny - ty) <= SNAP) { ny = ty; break; }
        }
      }
      this._reflowRackCanvas(canvas, layout, { movingBox: box, movingPos: { x: nx, y: ny } });
    });
    const finish = () => {
      if (!dragging) return;
      dragging = this._dragging = false;
      box.classList.remove("dragging-box");
      const fx = parseFloat(box.style.left) || 12;
      const fy = parseFloat(box.style.top) || 12;
      this._reflowRackCanvas(canvas, layout, { movingBox: box, movingPos: { x: fx, y: fy }, save: true });
    };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);

    // Couleur personnalisée du rack / imprimante (en mode édition)
    const colorInp = box.querySelector(".tt-box-color");
    const colorClear = box.querySelector(".tt-box-color-clear");
    if (colorInp) {
      colorInp.addEventListener("input", e => {
        const col = e.target.value;
        box.style.setProperty("--box-col", col);
        box.classList.add("tinted");
        layout[boxKey] = { ...(layout[boxKey] || {}), color: col };
        this._saveRackLayout(layout);
        if (colorClear) colorClear.style.display = "";
      });
    }
    if (colorClear) {
      colorClear.addEventListener("click", () => {
        box.style.removeProperty("--box-col");
        box.classList.remove("tinted");
        if (layout[boxKey]) {
          delete layout[boxKey].color;
          this._saveRackLayout(layout);
        }
        colorClear.style.display = "none";
      });
    }
  }

  _renderRacksView(filteredSpools) {
    const racks = Object.values(this._getRacks()).sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!racks.length) {
      this._domRacks.innerHTML = `<div class="tt-empty">${this._t("Aucun rack configuré dans Tiger Studio")}</div>`;
      this._domRackOptsHost?.replaceChildren();
      return;
    }

    // Préserver hauteur et position de scroll pour éviter tout saut de page au rafraîchissement
    const prevCanvas = this._domRacks.querySelector(".tt-rack-canvas");
    const prevScroll = prevCanvas ? { left: prevCanvas.scrollLeft, top: prevCanvas.scrollTop } : null;
    const prevH = this._domRacks.offsetHeight;
    if (prevH > 0) this._domRacks.style.minHeight = prevH + "px";
    const frag = document.createDocumentFragment();

    const filtering = Boolean(this._search || this._colorFilter || this._filter !== "Toutes");
    const visibleUids = new Set(filteredSpools.map(s => s.uid));
    const allSpools = this._deduplicated(this._allSpools());
    const inRacks = allSpools.filter(s => s.rack_id);
    const inAms = allSpools.filter(s => s.ams_entity && !s.rack_id);
    const unplaced = allSpools.filter(s => !s.rack_id && !s.ams_entity);
    const totalLocked = racks.reduce((acc, r) => {
      const dc = Math.max(1, r.depth_count || 1);
      let cnt = 0;
      for (const k of (r.locked_slots || [])) cnt += (k.length === 2 ? dc : 1);
      return acc + cnt;
    }, 0);
    const totalSlots = racks.reduce((acc, r) => acc + (r.level_count || 0) * (r.position_count || 0) * Math.max(1, r.depth_count || 1), 0);
    const usableSlots = Math.max(0, totalSlots - totalLocked);
    const pctOcc = usableSlots ? Math.round((inRacks.length / usableSlots) * 100) : 0;

    const prefs = this._loadRackPrefs();
    const statDefs = [
      { key: "racks",    label: this._t("Racks"),         html: `<div class="tt-rk-kpi"><strong>${racks.length}</strong><span>${this._t("Racks")}</span></div>` },
      { key: "occupied", label: this._t("Slots occupés"), html: `<div class="tt-rk-kpi"><strong>${inRacks.length} / ${usableSlots}</strong><span>${this._t("Slots occupés")}</span><div class="tt-rk-bar"><i style="width:${pctOcc}%"></i></div></div>` },
      { key: "free",     label: this._t("Libres"),        html: `<div class="tt-rk-kpi"><strong>${Math.max(0, usableSlots - inRacks.length)}</strong><span>${this._t("Libres")}</span></div>` },
      { key: "locked",   label: this._t("Bloqués"),       html: `<div class="tt-rk-kpi"><strong>${totalLocked}</strong><span>${this._t("Bloqués")}</span></div>` },
      { key: "ams",      label: this._t("Dans AMS"),      html: `<div class="tt-rk-kpi"><strong>${inAms.length}</strong><span>${this._t("Dans AMS")}</span></div>` },
      { key: "unplaced", label: this._t("Non rangées"),   html: `<div class="tt-rk-kpi"><strong>${unplaced.length}</strong><span>${this._t("Non rangées")}</span></div>` },
    ];
    const visibleStats = prefs.showStats ? statDefs.filter(st => prefs.stats[st.key] !== false) : [];

    // 1. Barre KPIs Racks (masquée totalement si aucune stat active)
    if (visibleStats.length) {
      const kpis = document.createElement("div");
      kpis.className = "tt-rk-kpis";
      kpis.innerHTML = visibleStats.map(st => st.html).join("");
      frag.appendChild(kpis);
    }

    const actionsFrag = document.createDocumentFragment();

    const layout = this._loadRackLayout();
    const trays = this._getBambuTrayEntities().sort((a, b) => a.entity_id.localeCompare(b.entity_id));
    const printers = new Map();
    trays.forEach(t => {
      const pName = this._printerName(t.entity_id);
      if (!printers.has(pName)) printers.set(pName, { title: this._slotInfo(t.entity_id).printer, offline: this._trayOffline(t.entity_id), ext: [], ams: new Map() });
      const entry = printers.get(pName);
      if (/external/i.test(t.entity_id)) {
        entry.ext.push(t);
      } else {
        const m = t.entity_id.match(/ams_(\d+)/i);
        const amsKey = m ? `AMS ${m[1]}` : "AMS";
        if (!entry.ams.has(amsKey)) entry.ams.set(amsKey, []);
        entry.ams.get(amsKey).push(t);
      }
    });
    const allBoxKeys = [...racks.map(r => "rack_" + r.id), ...[...printers.keys()].map(p => "printer_" + p)];
    const hiddenCount = allBoxKeys.filter(k => layout[k]?.hidden).length;

    // Raccourcis visibles uniquement lorsqu'un mode d'édition est actif
    if (this._rackBlockMode) {
      const exitBlock = document.createElement("button");
      exitBlock.type = "button";
      exitBlock.className = "tt-rk-lock block-mode";
      exitBlock.textContent = this._t("🚫 Fin blocage");
      exitBlock.addEventListener("click", () => {
        this._rackBlockMode = false;
        this._renderRacksView(filteredSpools);
      });
      actionsFrag.appendChild(exitBlock);
    }
    if (!this._rackLayoutLocked) {
      const exitMove = document.createElement("button");
      exitMove.type = "button";
      exitMove.className = "tt-rk-lock unlocked";
      exitMove.textContent = this._t("🔓 Verrouiller");
      exitMove.addEventListener("click", () => {
        this._rackLayoutLocked = true;
        this._renderRacksView(filteredSpools);
      });
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "tt-rk-reset";
      resetBtn.textContent = this._t("↺ Réinitialiser");
      resetBtn.addEventListener("click", () => {
        const cur = this._loadRackLayout();
        Object.keys(cur).forEach(k => { if (cur[k]) { delete cur[k].x; delete cur[k].y; } });
        this._saveRackLayout(cur);
        this._renderRacksView(filteredSpools);
      });
      actionsFrag.append(exitMove, resetBtn);
    }

    // Bouton + popover "Options" compact
    const optsWrap = document.createElement("div");
    optsWrap.className = "tt-rk-opts-wrap";
    const optsBtn = document.createElement("button");
    optsBtn.type = "button";
    optsBtn.className = "tt-rk-opts-btn" + (this._rackOptsOpen ? " open" : "");
    optsBtn.title = this._t("Options rapides de la vue Racks");
    optsBtn.textContent = this._t("⚙️ Options");

    const optsMenu = document.createElement("div");
    optsMenu.className = "tt-rk-opts-menu" + (this._rackOptsOpen ? " open" : "");
    // Empêche le click-outside sur document de fermer le menu après un re-render interne
    optsMenu.addEventListener("click", e => e.stopPropagation());

    optsBtn.addEventListener("click", e => {
      e.stopPropagation();
      this._rackOptsOpen = !this._rackOptsOpen;
      optsMenu.classList.toggle("open", this._rackOptsOpen);
      optsBtn.classList.toggle("open", this._rackOptsOpen);
    });

    // Section Style (Jauge / Photos)
    const secStyle = document.createElement("div");
    secStyle.className = "tt-rk-opts-sec";
    secStyle.innerHTML = `<div class="tt-rk-opts-head"><span class="tt-rk-opts-title">${this._t("Affichage")}</span></div>`;
    const styleSeg = document.createElement("div");
    styleSeg.className = "tt-rk-seg";
    styleSeg.style.width = "100%";
    for (const [val, lbl] of [["gauge", this._t("🎨 Jauge")], ["photo", this._t("🖼️ Photos")]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.style.flex = "1";
      b.className = this._rackViewStyle === val ? "active" : "";
      b.textContent = lbl;
      b.addEventListener("click", () => {
        this._rackViewStyle = val;
        try { localStorage.setItem("tigertag_rack_style", val); } catch {}
        this._persistUiSettings({ rack_style: val });
        this._renderRacksView(filteredSpools);
      });
      styleSeg.appendChild(b);
    }
    secStyle.appendChild(styleSeg);
    optsMenu.appendChild(secStyle);

    // Section Position "Non rangées"
    const secPos = document.createElement("div");
    secPos.className = "tt-rk-opts-sec";
    secPos.innerHTML = `<div class="tt-rk-opts-head"><span class="tt-rk-opts-title">${this._t("Zone « Non rangées »")}</span></div>`;
    const posGrid = document.createElement("div");
    posGrid.className = "tt-rk-opts-pos";
    for (const [val, lbl] of [["top", this._t("⬆ Haut")], ["bottom", this._t("⬇ Bas")], ["left", this._t("⬅ Gauche")], ["right", this._t("➡ Droite")]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = prefs.unplacedPos === val ? "active" : "";
      b.textContent = lbl;
      b.addEventListener("click", () => {
        const next = { ...this._loadRackPrefs(), unplacedPos: val };
        this._saveRackPrefs(next);
        this._renderRacksView(filteredSpools);
      });
      posGrid.appendChild(b);
    }
    secPos.appendChild(posGrid);
    optsMenu.appendChild(secPos);

    // Section Statistiques (afficher/masquer globalement + choix individuel)
    const secStats = document.createElement("div");
    secStats.className = "tt-rk-opts-sec";
    const statsHead = document.createElement("div");
    statsHead.className = "tt-rk-opts-head";
    statsHead.innerHTML = `<span class="tt-rk-opts-title">${this._t("Statistiques")}</span>`;
    const masterLbl = document.createElement("label");
    masterLbl.className = "tt-rk-opts-chk";
    masterLbl.innerHTML = `<input type="checkbox"${prefs.showStats ? " checked" : ""}><span>${this._t("Afficher")}</span>`;
    masterLbl.querySelector("input").addEventListener("change", e => {
      const next = { ...this._loadRackPrefs(), showStats: e.target.checked };
      this._saveRackPrefs(next);
      this._renderRacksView(filteredSpools);
    });
    statsHead.appendChild(masterLbl);
    secStats.appendChild(statsHead);

    const checksWrap = document.createElement("div");
    checksWrap.className = "tt-rk-opts-checks" + (prefs.showStats ? "" : " disabled");
    statDefs.forEach(st => {
      const lbl = document.createElement("label");
      lbl.className = "tt-rk-opts-chk";
      lbl.innerHTML = `<input type="checkbox"${prefs.stats[st.key] !== false ? " checked" : ""}><span>${st.label}</span>`;
      lbl.querySelector("input").addEventListener("change", e => {
        const cur = this._loadRackPrefs();
        cur.stats[st.key] = e.target.checked;
        this._saveRackPrefs(cur);
        this._renderRacksView(filteredSpools);
      });
      checksWrap.appendChild(lbl);
    });
    secStats.appendChild(checksWrap);
    optsMenu.appendChild(secStats);

    // Section Actions (Afficher/Masquer, Bloquer slots, Déplacer les racks)
    const secActs = document.createElement("div");
    secActs.className = "tt-rk-opts-sec";
    secActs.innerHTML = `<div class="tt-rk-opts-head"><span class="tt-rk-opts-title">${this._t("Racks & Disposition")}</span></div>`;
    const actsList = document.createElement("div");
    actsList.className = "tt-rk-opts-acts";

    const visBtn = document.createElement("button");
    visBtn.type = "button";
    visBtn.className = "tt-rk-lock" + (hiddenCount ? " unlocked" : "");
    visBtn.title = this._t("Choisir quels racks et imprimantes afficher");
    visBtn.textContent = "👁️ " + (hiddenCount
      ? this._t(hiddenCount > 1 ? "Afficher / Masquer ({n} masqués)" : "Afficher / Masquer ({n} masqué)", { n: hiddenCount })
      : this._t("Afficher / Masquer"));
    visBtn.addEventListener("click", () => {
      this._closeRackOpts();
      this._openVisibilityModal(racks, printers);
    });
    actsList.appendChild(visBtn);

    const blockBtn = document.createElement("button");
    blockBtn.type = "button";
    blockBtn.className = "tt-rk-lock" + (this._rackBlockMode ? " block-mode" : "");
    blockBtn.title = this._t("Cliquer sur un slot vide ou bloqué pour le bloquer/débloquer (ou clic droit à tout moment)");
    blockBtn.textContent = this._rackBlockMode ? this._t("🚫 Fin blocage slots") : this._t("🚫 Bloquer slots");
    blockBtn.addEventListener("click", () => {
      this._rackBlockMode = !this._rackBlockMode;
      this._renderRacksView(filteredSpools);
    });
    actsList.appendChild(blockBtn);

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.className = "tt-rk-lock" + (this._rackLayoutLocked ? "" : " unlocked");
    lockBtn.textContent = this._rackLayoutLocked ? this._t("🔒 Gestion des racks") : this._t("🔓 Verrouiller la gestion");
    lockBtn.addEventListener("click", () => {
      this._rackLayoutLocked = !this._rackLayoutLocked;
      this._renderRacksView(filteredSpools);
    });
    actsList.appendChild(lockBtn);

    secActs.appendChild(actsList);
    optsMenu.appendChild(secActs);

    optsWrap.append(optsBtn, optsMenu);
    actionsFrag.appendChild(optsWrap);
    this._domRackOptsHost?.replaceChildren(actionsFrag);

    // 2. Canvas libre pour les Racks et les Imprimantes Bambu Lab
    const canvas = document.createElement("div");
    canvas.className = "tt-rack-canvas"
      + (this._rackLayoutLocked ? "" : " unlocked")
      + (this._rackViewStyle === "photo" ? " tt-racks-photo" : "");
    let autoX = 16, autoY = 16, rowMaxH = 0;
    const canvasW = Math.max(960, this._domRacks.clientWidth || 1100);

    const placeBox = (box, key, estW, estH, color) => { // color : choisie dans Studio, prioritaire sur celle de la carte
      const saved = layout[key];
      box.dataset.boxKey = key;
      let x, y;
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        x = saved.x; y = saved.y;
      } else {
        if (autoX + estW > canvasW && autoX > 16) {
          autoX = 16; autoY += rowMaxH + 16; rowMaxH = 0;
        }
        x = autoX; y = autoY;
        autoX += estW + 16;
        rowMaxH = Math.max(rowMaxH, estH);
      }
      if (color || saved?.color) {
        box.style.setProperty("--box-col", color || saved.color);
        box.classList.add("tinted");
      }
      box.style.left = x + "px";
      box.style.top  = y + "px";
      canvas.appendChild(box);
      this._makeMovableBox(box, key, layout, canvas);
      return y + estH + 36;
    };

    const toolsHtml = (key, title) => `<span class="tt-rack-tools">
        <button type="button" class="tt-box-sensor-btn" data-env-key="${this._esc(key)}" title="${this._t("Configurer (couleur & sondes)")}">⚙️</button>
        <span class="tt-drag-handle" title="${this._esc(title)}">✥</span>
      </span>`;
    const envAll = this._loadEnvConfig();

    let maxBottom = 380;

    // Racks (Style Studio+ + 3D Escalier pour multi-profondeurs)
    racks.forEach(rack => {
      const boxKey = "rack_" + rack.id;
      if (layout[boxKey]?.hidden) return;
      const depthCount = Math.max(1, rack.depth_count || 1);
      const levels = rack.level_count || 0;
      const positions = rack.position_count || 0;
      const locked = rack.locked_slots || [];
      const isLocked = (l, p, d) => locked.some(k =>
        (k.length === 2 && k[0] === l && k[1] === p) || (k.length === 3 && k[0] === l && k[1] === p && k[2] === d)
      );

      const rackSpools = allSpools.filter(s => s.rack_id === rack.id);
      const bySlot = new Map();
      rackSpools.forEach(s => bySlot.set(`${s.rack_level}:${s.rack_position}:${s.rack_depth || 0}`, s));
      // Fantômes : place quittée par une bobine chargée dans une imprimante
      const ghosts = new Map();
      allSpools.forEach(s => {
        const from = s.loaded_from;
        if (from?.rackId === rack.id) ghosts.set(`${from.level}:${from.position}:${from.depth || 0}`, s);
      });

      const rEnvCfg = envAll[boxKey] || {};
      const rEnv = this._evalEnv(rEnvCfg);
      const box = document.createElement("div");
      box.className = "tt-rack-box" + (rEnv.cls || "");
      const rackLockedCount = locked.reduce((acc, k) => acc + (k.length === 2 ? depthCount : 1), 0);
      const total = Math.max(0, levels * positions * depthCount - rackLockedCount);
      box.innerHTML = `<div class="tt-rack-head">
        <div class="tt-rack-title">${this._esc(rack.name)}<small>${rackSpools.length}/${total}</small>${rEnv.html}</div>
        ${toolsHtml(boxKey, this._t("Déplacer ce rack"))}
      </div>`;
      const subGroups = [];
      if (levels > 1) {
        subGroups.push({
          title: this._t("Sondes par rangée"),
          items: Array.from({ length: levels }, (_, l) => ({ key: `lvl_${l}`, label: this._t("Rangée {name}", { name: this._levelName(rack, l) }) })),
        });
      }
      if (depthCount > 1) {
        subGroups.push({
          title: this._t("Sondes par profondeur"),
          items: Array.from({ length: depthCount }, (_, d) => ({ key: `dep_${d}`, label: d === 0 ? this._t("Devant") : this._t("Profondeur {n}", { n: d + 1 }) })),
        });
      }
      if (levels > 1 && depthCount > 1) {
        const combo = [];
        for (let l = 0; l < levels; l++) {
          for (let d = 0; d < depthCount; d++) {
            combo.push({ key: `lvl_${l}_dep_${d}`, label: this._t("Rangée {name}", { name: this._levelName(rack, l) }) + " · " + (d === 0 ? this._t("Devant") : this._t("Profondeur {n}", { n: d + 1 })) });
          }
        }
        subGroups.push({ title: this._t("Sondes par rangée et profondeur"), items: combo });
      }
      box.querySelector(".tt-box-sensor-btn")?.addEventListener("click", () => this._openEnvModal(boxKey, rack.name, subGroups));

      const isPhoto = this._rackViewStyle === "photo";
      const makeSlot = (l, p, d) => {
        const el = document.createElement("div");
        const code = this._slotCode(rack, l, p, d);
        const occ = bySlot.get(`${l}:${p}:${d}`);
        const ghost = occ ? null : ghosts.get(`${l}:${p}:${d}`);
        const shown = occ || ghost;
        if (isLocked(l, p, d)) {
          el.className = "tt-rslot locked";
          el.title = `[${code}] ` + this._t("Slot bloqué — cliquer (mode blocage) ou clic droit pour débloquer");
          el.addEventListener("contextmenu", e => {
            e.preventDefault();
            this._toggleSlotLock(rack.id, l, p, d, code, true);
          });
          if (this._rackBlockMode) {
            el.addEventListener("click", () => this._toggleSlotLock(rack.id, l, p, d, code, true));
          }
          return el;
        }
        el.className = "tt-rslot" + (occ ? " occupied" : "") + (ghost ? " ghost" : "") + (!occ && this._rackBlockMode ? " can-block" : "");
        if (!shown) el.title = `[${code}] ` + this._t("Libre — clic droit pour bloquer");
        if (shown) {
          if (this._rackViewStyle === "photo") {
            const pct = Math.max(8, this._pct(shown.weight, shown.capacity));
            const bc  = this._barColor(shown.weight, shown.capacity);
            el.style.borderColor = shown.color_hex || "rgba(255,255,255,.3)";
            el.innerHTML = (shown.img_url
              ? `<img class="tt-rslot-photo" src="${this._esc(shown.img_url)}" alt="" decoding="sync">`
              : `<div class="tt-rslot-solid" style="background:${this._colorBackground(shown)}"></div>`)
              + `<div class="tt-rslot-mini-bar"><i style="width:${pct}%;background:${bc}"></i></div>`;
          } else {
            const pct = Math.max(16, this._pct(shown.weight, shown.capacity));
            el.innerHTML = `<div class="tt-rslot-fill" style="height:${pct}%;background:${this._colorBackground(shown)}"><span class="tt-rslot-mat">${this._esc((shown.material || "").slice(0, 4))}</span></div>`;
          }
          this._bindRackTip(el, shown, ghost ? `🖨 ${ghost.loaded_in}` : code);
        }
        if (ghost && !this._rackBlockMode) el.addEventListener("click", () => this._openPanel(ghost));
        if (occ) {
          el.draggable = true;
          if (filtering) el.classList.add(visibleUids.has(occ.uid) ? "highlighted" : "dimmed");
          el.addEventListener("click", () => this._openPanel(occ));
          el.addEventListener("dragstart", e => {
            this._dragSpoolUid = occ.uid;
            e.dataTransfer.setData("text/plain", occ.uid);
            this._domTip?.classList.remove("show");
          });
        } else {
          el.addEventListener("contextmenu", e => {
            e.preventDefault();
            this._toggleSlotLock(rack.id, l, p, d, code, false);
          });
          if (this._rackBlockMode) {
            el.addEventListener("click", () => this._toggleSlotLock(rack.id, l, p, d, code, false));
          }
        }
        el.addEventListener("dragover", e => { e.preventDefault(); el.classList.add("drag-over"); });
        el.addEventListener("dragleave", () => el.classList.remove("drag-over"));
        el.addEventListener("drop", e => {
          e.preventDefault(); el.classList.remove("drag-over");
          const uid = e.dataTransfer.getData("text/plain") || this._dragSpoolUid;
          if (uid) this._dropSpoolToRack(uid, rack.id, l, p, d, occ);
        });
        return el;
      };

      const lvlW = Math.max(17, ...Array.from({ length: levels }, (_, l) => this._levelName(rack, l).length * 8));
      const colNums = pad => {
        const nums = document.createElement("div");
        nums.className = "tt-col-nums";
        nums.style.paddingLeft = pad + "px";
        for (let p = 0; p < positions; p++) nums.innerHTML += `<span>${this._esc(this._positionName(rack, p))}</span>`;
        return nums;
      };
      if (depthCount > 1) {
        // 3D Escalier pour CHAQUE rangée (A, B, C…), séparé par un trait comme dans Studio
        const stepY = 20, stepX = 16;
        for (let l = 0; l < levels; l++) {
          const subCfg = (rEnvCfg.sub || {})[`lvl_${l}`];
          const subEnv = subCfg ? this._evalEnv({ ...rEnvCfg, ...subCfg }) : { level: "ok", html: "" };
          const shelf = document.createElement("div");
          shelf.className = "tt-depth-shelf" + (subEnv.cls || "");
          if (levels > 1 || subEnv.html) {
            const head = document.createElement("div");
            head.className = "tt-shelf-head";
            if (levels > 1) {
              const lbl = document.createElement("span");
              lbl.className = "tt-rack-lvl";
              lbl.textContent = this._t("Rangée {name}", { name: this._levelName(rack, l) });
              lbl.style.width = "auto";
              head.appendChild(lbl);
            }
            if (subEnv.html) head.insertAdjacentHTML("beforeend", subEnv.html);
            shelf.appendChild(head);
          }
          const stack = document.createElement("div");
          stack.className = "tt-depth-stack";
          stack.style.paddingTop = ((depthCount - 1) * stepY) + "px";
          stack.style.paddingRight = ((depthCount - 1) * stepX) + "px";
          for (let d = depthCount - 1; d >= 0; d--) {
            const dSub = (rEnvCfg.sub || {})[`lvl_${l}_dep_${d}`] || (rEnvCfg.sub || {})[`dep_${d}`];
            const dEnv = dSub ? this._evalEnv({ ...rEnvCfg, ...dSub }) : { level: "ok", html: "" };
            const layer = document.createElement("div");
            layer.className = "tt-depth-layer " + (d === 0 ? "is-front" : "is-back") + (dEnv.cls || "");
            layer.style.zIndex = String(depthCount - d);
            if (d > 0) {
              layer.style.top = ((depthCount - 1 - d) * stepY) + "px";
              layer.style.left = (d * stepX) + "px";
            }
            for (let p = 0; p < positions; p++) layer.appendChild(makeSlot(l, p, d));
            stack.appendChild(layer);
          }
          shelf.append(stack, colNums(0));
          box.appendChild(shelf);
        }
      } else {
        box.appendChild(colNums(lvlW + 5));
        for (let l = 0; l < levels; l++) {
          const subCfg = (rEnvCfg.sub || {})[`lvl_${l}`];
          const subEnv = subCfg ? this._evalEnv({ ...rEnvCfg, ...subCfg }) : { level: "ok", html: "" };
          const row = document.createElement("div");
          row.className = "tt-rack-row" + (subEnv.cls || "");
          const lbl = document.createElement("span");
          lbl.className = "tt-rack-lvl"; lbl.textContent = this._levelName(rack, l);
          lbl.style.width = lvlW + "px"; lbl.style.flex = "none";
          row.appendChild(lbl);
          for (let p = 0; p < positions; p++) row.appendChild(makeSlot(l, p, 0));
          if (subEnv.html) row.insertAdjacentHTML("beforeend", subEnv.html);
          box.appendChild(row);
        }
      }

      const estW = positions * 39 + (depthCount > 1 ? depthCount * 18 + (levels > 1 ? 26 : 0) : 37 + lvlW);
      const shelfH = 66 + (depthCount > 1 ? (depthCount - 1) * 20 + 36 : 6);
      const estH = levels * shelfH + 56;
      maxBottom = Math.max(maxBottom, placeBox(box, "rack_" + rack.id, estW, estH, rack.color));
    });

    // Imprimantes Bambu Lab (AMS + EXT.) déplaçables librement sur le même canvas !
    printers.forEach((grp, pName) => {
      const pKey = "printer_" + pName;
      if (layout[pKey]?.hidden) return;
      const pEnvCfg = envAll[pKey] || {};
      const pEnv = this._evalEnv(pEnvCfg);
      const box = document.createElement("div");
      box.className = "tt-rack-box" + (grp.offline ? " offline" : "") + (pEnv.cls || "");
      box.style.minWidth = "232px";
      box.innerHTML = `<div class="tt-rack-head">
        <div class="tt-rack-title"><span class="tt-dot-on"></span>${this._esc(grp.title)}${grp.offline ? `<small>${this._t("Hors ligne")}</small>` : ""}${pEnv.html}</div>
        ${toolsHtml(pKey, this._t("Déplacer cette imprimante"))}
      </div>`;
      const pSubs = grp.ams.size
        ? [{ title: this._t("Sondes par AMS"), items: [...grp.ams.keys()].map(amsName => ({ key: amsName, label: amsName })) }]
        : [];
      box.querySelector(".tt-box-sensor-btn")?.addEventListener("click", () => this._openEnvModal(pKey, grp.title, pSubs));

      const renderTraySlot = tray => {
        const { slot, label: where } = this._slotInfo(tray.entity_id);
        const label = slot || "Ext.";
        // Priorité #1 : bobine TigerTag (Firestore loaded_in ou emplacement HA), repli #2 : état imprimante
        const occ = allSpools.find(s => s.ams_entity === tray.entity_id)
          || allSpools.find(s => s.loaded_in === where);
        const el = document.createElement("div");
        el.className = "tt-ams-slot" + (occ ? " occupied" : "") + (occ?.mismatch ? " mismatch" : "");
        if (!occ) el.title = where;
        if (occ) {
          el.draggable = true;
          if (filtering) el.classList.add(visibleUids.has(occ.uid) ? "highlighted" : "dimmed");
          const pct = Math.max(8, this._pct(occ.weight, occ.capacity));
          const bc  = this._barColor(occ.weight, occ.capacity);
          el.style.borderColor = occ.color_hex || "var(--tt-green)";
          if (this._rackViewStyle === "photo") {
            el.style.background = "var(--card-background-color)";
            el.innerHTML = `<span class="tt-ams-code-badge">${this._esc(label)}</span>`
              + (occ.img_url
                ? `<img class="tt-rslot-photo" src="${this._esc(occ.img_url)}" alt="" decoding="sync">`
                : `<div class="tt-rslot-solid" style="background:${this._colorBackground(occ)}"></div>`)
              + `<div class="tt-rslot-mini-bar"><i style="width:${pct}%;background:${bc}"></i></div>`;
          } else {
            el.style.background = "var(--card-background-color)";
            el.innerHTML = `<span class="tt-ams-code-badge">${this._esc(label)}</span>`
              + `<div style="flex:1;display:flex;align-items:flex-end;width:100%"><div class="tt-rslot-fill" style="height:${Math.max(22, pct)}%;background:${this._colorBackground(occ)}"><span class="tt-rslot-mat">${this._esc((occ.material || "").slice(0, 5))}</span></div></div>`;
          }
          this._bindRackTip(el, occ, where);
          el.addEventListener("click", () => this._openPanel(occ));
          el.addEventListener("dragstart", e => {
            this._dragSpoolUid = occ.uid;
            e.dataTransfer.setData("text/plain", occ.uid);
            this._domTip?.classList.remove("show");
          });
        } else {
          const bambuColor = tray.attributes.color ? "#" + String(tray.attributes.color).replace(/^#/, "").slice(0, 6) : "";
          const bambuType = tray.attributes.type || "";
          if (bambuColor && /^#[0-9a-fA-F]{6}$/.test(bambuColor) && bambuType && bambuType !== "Empty") {
            el.style.background = bambuColor;
            el.innerHTML = `<span class="tt-ams-code">${this._esc(label)}</span><span class="tt-ams-mat">${this._esc(bambuType.slice(0, 5))}</span>`;
          } else {
            el.innerHTML = `<span class="tt-ams-code">${this._esc(label)}</span>`;
          }
        }
        el.addEventListener("dragover", e => { e.preventDefault(); el.classList.add("drag-over"); });
        el.addEventListener("dragleave", () => el.classList.remove("drag-over"));
        el.addEventListener("drop", e => {
          e.preventDefault(); el.classList.remove("drag-over");
          const uid = e.dataTransfer.getData("text/plain") || this._dragSpoolUid;
          if (uid) this._dropSpoolToAms(uid, tray.entity_id);
        });
        return el;
      };

      if (grp.ext.length) {
        const lbl = document.createElement("div"); lbl.className = "tt-ams-grp-lbl"; lbl.textContent = "EXT.";
        const row = document.createElement("div"); row.className = "tt-ams-grid";
        grp.ext.forEach(t => row.appendChild(renderTraySlot(t)));
        box.append(lbl, row);
      }
      grp.ams.forEach((list, amsName) => {
        const aCfg = (pEnvCfg.sub || {})[amsName];
        const aEnv = aCfg ? this._evalEnv({ ...pEnvCfg, ...aCfg }) : { level: "ok", html: "" };
        const unit = document.createElement("div");
        unit.className = "tt-ams-unit" + (aEnv.cls || "");
        const lbl = document.createElement("div");
        lbl.className = "tt-ams-grp-lbl";
        lbl.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px";
        lbl.innerHTML = `<span>${this._esc(amsName)}</span>${aEnv.html}`;
        const row = document.createElement("div"); row.className = "tt-ams-grid";
        list.forEach(t => row.appendChild(renderTraySlot(t)));
        unit.append(lbl, row);
        box.appendChild(unit);
      });

      const estH = 60 + (grp.ext.length ? 86 : 0) + grp.ams.size * 86;
      maxBottom = Math.max(maxBottom, placeBox(box, "printer_" + pName, 240, estH));
    });

    canvas.style.minHeight = maxBottom + "px";

    // 3. Zone "Non rangées" (positionnable haut / bas / gauche / droite)
    const isSide = prefs.unplacedPos === "left" || prefs.unplacedPos === "right";
    const isPhotoView = this._rackViewStyle === "photo";
    const unp = document.createElement("div");
    unp.className = "tt-unplaced"
      + (isSide ? " is-side" : "")
      + (isPhotoView ? " is-photo" : "")
      + (this._filter === "Non placées" ? " focus-unplaced" : "");
    unp.innerHTML = `<span class="tt-unplaced-lbl">📦 ${this._t("Non rangées")} <small>${this._t("(déposer ici pour sortir d'un rack)")}</small>${isSide ? "" : " :"}</span>`;
    const unpItems = document.createElement("div");
    unpItems.className = "tt-unplaced-items";
    unplaced.forEach(s => {
      const ch = document.createElement("div");
      if (isPhotoView) {
        const pct = Math.max(8, this._pct(s.weight, s.capacity));
        const bc  = this._barColor(s.weight, s.capacity);
        ch.className = "tt-unplaced-photo";
        ch.style.borderColor = s.color_hex || "rgba(255,255,255,.3)";
        ch.innerHTML = (s.img_url
          ? `<img class="tt-rslot-photo" src="${this._esc(s.img_url)}" alt="" decoding="sync">`
          : `<div class="tt-rslot-solid" style="background:${this._colorBackground(s)}"></div>`)
          + `<div class="tt-rslot-mini-bar"><i style="width:${pct}%;background:${bc}"></i></div>`;
      } else {
        ch.className = "tt-unplaced-chip";
        ch.innerHTML = `<span class="tt-unplaced-sw" style="background:${this._colorBackground(s)}"></span><span>${this._esc(s.name)} (${Math.round(s.weight)} g)</span>`;
      }
      if (filtering) ch.classList.add(visibleUids.has(s.uid) ? "highlighted" : "dimmed");
      ch.draggable = true;
      this._bindRackTip(ch, s);
      ch.addEventListener("click", () => this._openPanel(s));
      ch.addEventListener("dragstart", e => {
        this._dragSpoolUid = s.uid;
        e.dataTransfer.setData("text/plain", s.uid);
        this._domTip?.classList.remove("show");
      });
      unpItems.appendChild(ch);
    });
    unp.appendChild(unpItems);
    unp.addEventListener("dragover", e => { e.preventDefault(); unp.classList.add("drag-over"); });
    unp.addEventListener("dragleave", () => unp.classList.remove("drag-over"));
    unp.addEventListener("drop", e => {
      e.preventDefault(); unp.classList.remove("drag-over");
      const uid = e.dataTransfer.getData("text/plain") || this._dragSpoolUid;
      if (uid) this._dropSpoolUnplaced(uid);
    });

    const body = document.createElement("div");
    body.className = "tt-rk-body " + (isSide ? "is-side" : "is-stack");
    if (prefs.unplacedPos === "top" || prefs.unplacedPos === "left") body.append(unp, canvas);
    else body.append(canvas, unp);
    frag.appendChild(body);

    if (this._envOnly && this._patchEnv(this._domRacks, frag)) {
      this._domRacks.style.minHeight = "";
      return;
    }
    // Photos déjà affichées réutilisées : une image recréée clignote le temps d'être décodée
    const photos = new Map();
    this._domRacks.querySelectorAll("img.tt-rslot-photo").forEach(img => {
      photos.set(img.src, [...(photos.get(img.src) || []), img]);
    });
    frag.querySelectorAll("img.tt-rslot-photo").forEach(img => {
      const shown = photos.get(img.src)?.pop();
      if (shown) img.replaceWith(shown);
    });
    this._domTip?.classList.remove("show");   // sa bobine a pu partir de sous la souris
    // Remplacement atomique sans effondrement de hauteur → zéro saut de scroll
    this._domRacks.replaceChildren(frag);
    if (prevScroll) {
      canvas.scrollLeft = prevScroll.left;
      canvas.scrollTop  = prevScroll.top;
    }
    if (!this._rackResizeObs && typeof ResizeObserver !== "undefined" && this._domRacks) {
      this._rackResizeObs = new ResizeObserver(() => {
        if (this._viewMode !== "racks") return;
        const c = this._domRacks?.querySelector(".tt-rack-canvas");
        if (!c || c.clientWidth === this._lastRackCanvasW) return;
        this._reflowRackCanvas(c, this._loadRackLayout());
      });
      this._rackResizeObs.observe(this._domRacks);
    }

    requestAnimationFrame(() => {
      this._reflowRackCanvas(canvas, layout);
      this._domRacks.style.minHeight = "";
    });
  }

  /* ── Vue Tableau (style Tiger Studio Manager + infos HA) ────────────── */
  _renderTable(spools, thr) {
    const cols = [
      { key:"img",      label:"",          sortable:false },
      { key:"type",     label:this._t("Type"),      sortable:true  },
      { key:"material", label:this._t("Matière"),   sortable:true  },
      { key:"brand",    label:this._t("Marque"),    sortable:true  },
      { key:"name",     label:this._t("Nom"),       sortable:true  },
      { key:"color",    label:this._t("Couleur"),   sortable:false },
      { key:"weight",   label:this._t("Poids"),     sortable:true  },
      { key:"capacity", label:this._t("Capacité"),  sortable:true  },
      { key:"room",     label:this._t("Lieu"),      sortable:true  },
      { key:"updated",  label:this._t("Màj"),       sortable:true  },
    ];

    const favSet = this._favoriteProducts();

    // Tri
    const sorted = [...spools].sort((a,b) => {
      let av = this._sortVal(a, this._sortCol);
      let bv = this._sortVal(b, this._sortCol);
      if (av < bv) return -this._sortDir;
      if (av > bv) return  this._sortDir;
      return 0;
    });

    this._domTable.innerHTML = "";
    if (!sorted.length) {
      this._domTable.innerHTML = `<div class="tt-empty">${this._t("Aucune bobine trouvée")}</div>`;
      return;
    }

    const table = document.createElement("table");
    table.className = "tt-table";

    // En-tête
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    cols.forEach(col => {
      const th = document.createElement("th");
      th.dataset.col = col.key;
      if (col.sortable) {
        const isSorted = this._sortCol === col.key;
        th.className = isSorted ? "sorted" : "";
        th.innerHTML = `${col.label}<span class="tt-sort-icon">${isSorted ? (this._sortDir===1?"▲":"▼") : "⌄"}</span>`;
        th.addEventListener("click", () => {
          if (this._sortCol === col.key) this._sortDir *= -1;
          else { this._sortCol = col.key; this._sortDir = 1; }
          this._renderGrid();
        });
      } else {
        th.textContent = col.label;
      }
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    // Corps
    const tbody = document.createElement("tbody");
    sorted.forEach(s => {
      const tr = document.createElement("tr");
      if (s.entity_id === this._selected) tr.classList.add("selected");
      if (s.weight < thr && s.weight >= 0) tr.classList.add("low-stock");

      // Vignette 50×50 avec badges Studio (recyclé/refill, twin/TD, favori)
      const tdImg = document.createElement("td");
      const thumb = document.createElement("div");
      thumb.className = "tt-thumb-box";
      if (s.img_url) {
        const img = document.createElement("img");
        img.className = "tt-table-img"; img.src = s.img_url; img.loading = "lazy";
        img.onerror = () => { img.remove(); thumb.prepend(this._tableColorDiv(s)); };
        thumb.appendChild(img);
      } else {
        thumb.appendChild(this._tableColorDiv(s));
      }
      if (s.is_recycled || s.is_refill) {
        const d = document.createElement("span");
        d.className = "tt-thumb-dot tl";
        d.textContent = s.is_recycled ? "♻" : "R";
        d.title = s.is_recycled ? this._t("Recyclé") : this._t("Refill");
        thumb.appendChild(d);
      }
      if (s.td != null && s.td !== "") {
        const d = document.createElement("span");
        d.className = "tt-thumb-td";
        d.textContent = `TD ${s.td}`;
        thumb.appendChild(d);
      } else if (s.has_twin) {
        const d = document.createElement("span");
        d.className = "tt-thumb-dot bl";
        d.textContent = "🔗";
        d.title = "Twin Tag";
        thumb.appendChild(d);
      }
      if (this._isFavorite(s, favSet)) {
        const d = document.createElement("span");
        d.className = "tt-thumb-dot br";
        d.textContent = "★";
        d.title = this._t("Favori");
        thumb.appendChild(d);
      }
      tdImg.appendChild(thumb);
      tr.appendChild(tdImg);

      // Type (pillule dorée TigerTag+ / claire TigerTag)
      const tdType = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = s.is_plus ? "tt-pill-plus" : "tt-pill-base";
      badge.textContent = s.is_plus ? "TigerTag+" : "TigerTag";
      tdType.appendChild(badge);
      tr.appendChild(tdType);

      // Matière (+ série façon Studio : "PLA Magic Silk", "R-PETG Impact"…)
      const tdMat = document.createElement("td");
      const matTxt = [s.material, s.series].filter(Boolean).join(" ");
      tdMat.textContent = matTxt || "—";
      tr.appendChild(tdMat);

      // Marque
      const tdBrand = document.createElement("td");
      tdBrand.textContent = s.brand || "—";
      tr.appendChild(tdBrand);

      // Nom
      const tdName = document.createElement("td");
      tdName.style.fontWeight = "600";
      tdName.textContent = s.name || "—";
      tr.appendChild(tdName);

      // Couleur — pastille ronde mono ou multicolore
      const tdColor = document.createElement("td");
      const colorDot = document.createElement("div");
      colorDot.style.cssText = "width:22px;height:22px;border-radius:50%;border:1px solid var(--divider-color)";
      colorDot.style.background = this._colorBackground(s);
      tdColor.appendChild(colorDot);
      tr.appendChild(tdColor);

      // Poids avec barre Studio épaisse
      const tdW = document.createElement("td");
      const pct = this._pct(s.weight, s.capacity);
      const bc  = this._barColor(s.weight, s.capacity);
      tdW.innerHTML = `<div class="tt-tw-val">${Math.round(s.weight)} g</div><div class="tt-table-bar"><div class="tt-table-bar-fill" style="width:${pct}%;background:${bc}"></div></div>`;
      tr.appendChild(tdW);

      // Capacité
      const tdCap = document.createElement("td");
      tdCap.textContent = s.capacity + " g";
      tr.appendChild(tdCap);

      // Lieu (AMS ou Rack + slot)
      const tdRoom = document.createElement("td");
      if (s.ams_entity && this._hass?.states[s.ams_entity]) {
        const n = this._shortAmsName(s.ams_entity);
        tdRoom.innerHTML = `<span class="tt-tag tt-tag-ams">${this._esc(n)}</span>`;
      } else if (s.rack_name) {
        const lbl = s.rack_slot ? `${s.rack_name} · ${s.rack_slot}` : s.rack_name;
        tdRoom.innerHTML = `<span class="tt-tag tt-tag-room">${this._esc(lbl)}</span>`;
      } else {
        tdRoom.innerHTML = `<span style="color:var(--secondary-text-color);font-size:11px">—</span>`;
      }
      tr.appendChild(tdRoom);

      // Màj
      const tdUpd = document.createElement("td");
      tdUpd.style.color = "var(--secondary-text-color)";
      tdUpd.style.fontSize = "12px";
      tdUpd.textContent = s.last_update ? this._relTime(s.last_update) : "—";
      tr.appendChild(tdUpd);

      tr.addEventListener("click", () => this._openPanel(s));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    this._domTable.appendChild(table);
  }

  _sortVal(s, col) {
    switch(col) {
      case "name":     return (s.name||"").toLowerCase();
      case "material": return (s.material||"").toLowerCase();
      case "brand":    return (s.brand||"").toLowerCase();
      case "weight":   return s.weight;
      case "capacity": return s.capacity;
      case "room":     return (s.rack_name||s.ams_entity||"").toLowerCase();
      case "type":     return s.is_plus ? 0 : 1;
      case "updated":  return s.last_update || 0;
      default:         return "";
    }
  }

  _relTime(ts) {
    const diff = Math.round((Date.now()/1000) - ts);
    if (diff < 60)   return this._t("{n}s", { n: diff });
    if (diff < 3600) return this._t("{n}m", { n: Math.round(diff/60) });
    if (diff < 86400)return this._t("{n}h", { n: Math.round(diff/3600) });
    return this._t("{n}j", { n: Math.round(diff/86400) });
  }

  _tableColorDiv(s) {
    const d = document.createElement("div");
    d.className = "tt-table-color";
    d.style.background = this._colorBackground(s);
    return d;
  }

  _colorBackground(s) {
    // Logique calquée sur l'app officielle TigerTag Studio Manager
    const aspects = [s.aspect1, s.aspect2].map(a => (a || "").toLowerCase());
    const isRainbow  = aspects.some(a => a.includes("rainbow")  || a.includes("multicolor"));
    const isTricolor = aspects.some(a => a.includes("tricolor") || a.includes("tri color") || a.includes("tricolore"));
    const isBicolor  = aspects.some(a => a.includes("bicolor")  || a.includes("bi color")  || a.includes("bicolore"));

    // Normalise une couleur #RRGGBBAA ou #RRGGBB → #RRGGBB valide pour CSS
    const norm = c => {
      const s2 = (c || "").trim().replace(/^#/, "");
      const h6  = s2.length === 8 ? s2.slice(0, 6) : s2;
      return /^[0-9a-fA-F]{6}$/.test(h6) ? "#" + h6 : null;
    };

    const cls       = (s.color_list || []).map(norm).filter(Boolean);
    const colorType = s.color_type || "";

    // Priorité 1 : online_color_list avec type explicite
    if (cls.length >= 2 && colorType === "conic_gradient") {
      // Boucle fermée : on répète la 1ère couleur à la fin pour un dégradé lisse
      return `conic-gradient(from 0deg, ${cls.join(", ")}, ${cls[0]})`;
    }
    if (cls.length >= 2 && colorType === "gradient") {
      return `linear-gradient(90deg, ${cls.join(", ")})`;
    }
    if (cls.length >= 2) {
      // Plusieurs couleurs sans type → dégradé conique avec parts égales
      const step = 360 / cls.length;
      const stops = cls.map((c, i) => `${c} ${i*step}deg ${(i+1)*step}deg`).join(", ");
      return `conic-gradient(${stops})`;
    }
    if (cls.length === 1) {
      return cls[0]; // online_color_list mono → priorité sur la couleur RFID
    }

    // Priorité 2 : aspects + couleurs RGB du chip RFID
    const c1 = s.color_hex  || null;
    const c2 = s.color_hex2 || null;
    const c3 = s.color_hex3 || null;
    const rfidColors = [c1, c2, c3].filter(Boolean);

    if (isRainbow && isTricolor) {
      const [r1="#ff4d4d", r2="#ffd93d", r3="#4da3ff"] = rfidColors;
      return `linear-gradient(90deg, ${r1} 0%, ${r2} 50%, ${r3} 100%)`;
    }
    if (isRainbow && isBicolor) {
      const [r1="#ff7a00", r2="#8a2be2"] = rfidColors;
      return `linear-gradient(90deg, ${r1} 0%, ${r2} 100%)`;
    }
    if (isRainbow) {
      if (rfidColors.length >= 2) return `linear-gradient(90deg, ${rfidColors.join(", ")})`;
      if (rfidColors.length === 1) return rfidColors[0];
      return "linear-gradient(90deg, #ff0000, #ff8800, #ffff00, #00cc00, #0000ff, #8b00ff)";
    }
    if (isTricolor) {
      const [t1="#cccccc", t2="#888888", t3] = rfidColors;
      const _t3 = t3 || t1;
      return `conic-gradient(${t1} 0deg 120deg, ${t2} 120deg 240deg, ${_t3} 240deg 360deg)`;
    }
    if (isBicolor) {
      const [b1="#cccccc", b2="#ffffff"] = rfidColors;
      return `conic-gradient(${b1} 0deg 180deg, ${b2} 180deg 360deg)`;
    }

    // Fallback : couleur principale
    return s.color_hex || "#888888";
  }

  _syncPanelWeight() {
    if (!this._selected || this._editWeight !== null) return;
    const s = this._allSpools().find(x => x.entity_id === this._selected);
    if (!s) return;
    const wval  = this._domPanel.querySelector("#tt-wval");
    const wbar  = this._domPanel.querySelector("#tt-wbar");
    const range = this._domPanel.querySelector("#tt-range");
    const winp  = this._domPanel.querySelector("#tt-winput");
    if (!wval) return;
    // Ligne du haut = poids NET
    wval.textContent = Math.round(s.weight) + " g";
    if (wbar) { wbar.style.width = this._pct(s.weight, s.capacity) + "%"; wbar.style.background = this._barColor(s.weight, s.capacity); }
    // Slider et input = poids BRUT (net + tare)
    const wBrut = Math.round(s.weight) + (s.tare || 0);
    if (range && range !== document.activeElement) range.value = wBrut;
    if (winp  && winp  !== document.activeElement) winp.value  = wBrut;
  }

  /* ── Carte bobine ────────────────────────────────────────────────────── */
  _spoolCard(s, thr) {
    const isSel = s.entity_id === this._selected;
    const isLow = s.weight < thr && s.weight >= 0;
    const pct   = this._pct(s.weight, s.capacity);
    const bc    = this._barColor(s.weight, s.capacity);

    const card = document.createElement("div");
    card.className = "tt-spool" + (isSel ? " selected" : "") + (isLow ? " low-stock" : "");
    card.dataset.eid = s.entity_id;
    card.dataset.uid = s.uid;   // nécessaire pour la mise à jour différentielle

    const imgWrap = document.createElement("div");
    imgWrap.className = "tt-spool-img-wrap";
    if (s.img_url) {
      const img = document.createElement("img");
      img.className = "tt-spool-img"; img.src = s.img_url; img.loading = "lazy";
      img.onerror = () => { imgWrap.removeChild(img); imgWrap.appendChild(this._colorDiv(s, "tt-spool-color")); };
      imgWrap.appendChild(img);
    } else {
      imgWrap.appendChild(this._colorDiv(s, "tt-spool-color"));
    }
    // Badges en haut à gauche sur l'image (Refill / Recyclé, style Studio)
    if (s.is_refill || s.is_recycled) {
      const tl = document.createElement("div");
      tl.className = "tt-top-left-badges";
      tl.innerHTML = (s.is_refill ? `<span class="tt-tag tt-tag-refill-pill">${this._t("Refill")}</span>` : "")
                   + (s.is_recycled ? `<span class="tt-tag tt-tag-eco-pill" title="${this._t("Filament recyclé")}">♻</span>` : "");
      imgWrap.appendChild(tl);
    }

    // Badge twin avec logo chaîne
    if (s.has_twin) {
      const dot = document.createElement("div");
      dot.className = "tt-twin-dot"; dot.title = this._t("Twin Tag — 2 puces RFID");
      dot.innerHTML = LINK_SVG;
      imgWrap.appendChild(dot);
    }
    card.appendChild(imgWrap);

    // Emplacement AMS — nom court depuis hass.states si possible
    let amsLabel = null;
    if (s.ams_entity) amsLabel = this._shortAmsName(s.ams_entity);

    // Badges en overlay bas-gauche sur l'image : TD + emplacement (rack + slot)
    const tdBadge = s.td != null && s.td !== "" ? `<span class="tt-tag tt-tag-td">TD ${this._esc(s.td)}</span>` : "";
    const rackTxt = s.rack_name ? (s.rack_slot ? `${s.rack_name} · ${s.rack_slot}` : s.rack_name) : "";
    const locBadge = amsLabel
      ? `<span class="tt-tag tt-tag-ams" title="${this._esc(s.ams_entity || '')}">${this._esc(amsLabel)}</span>`
      : rackTxt
        ? `<span class="tt-tag tt-tag-room">${this._esc(rackTxt)}</span>`
        : "";
    const allBadges = tdBadge + locBadge;

    if (allBadges) {
      const badgeOverlay = document.createElement("div");
      badgeOverlay.className = "tt-panel-badges";
      badgeOverlay.style.cssText = "position:absolute;bottom:8px;left:8px;top:auto;display:flex;gap:4px;flex-wrap:wrap";
      badgeOverlay.innerHTML = allBadges;
      imgWrap.appendChild(badgeOverlay);
    }

    const isFav = this._isFavorite(s, this._favoriteProducts());
    const tierBadge = `<span class="tt-tag ${s.is_plus ? "tt-tag-plus-gold" : "tt-tag-base"}">${s.is_plus ? "TigerTag+" : "TigerTag"}</span>`;
    const body = document.createElement("div");
    body.className = "tt-spool-body";
    body.innerHTML = `
      <div class="tt-spool-name">${this._esc(s.name)}</div>
      <div class="tt-spool-sub">${this._esc(s.material)}${s.brand ? " · " + this._esc(s.brand) : ""}</div>
      <div class="tt-spool-foot">
        <span class="tt-spool-weight">${Math.round(s.weight)} g</span>
        <span style="display:inline-flex;align-items:center;gap:4px">${isFav ? `<span class="tt-fav-star" title="${this._t("Favori")}">★</span>` : ""}${tierBadge}</span>
      </div>
      <div class="tt-bar"><div class="tt-bar-fill" style="width:${pct}%;background:${bc}"></div></div>`;
    card.appendChild(body);
    card.addEventListener("click", () => this._openPanel(s));
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${s.name || this._t("Bobine")} — ${Math.round(s.weight)} g`);
    card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._openPanel(s); } });
    return card;
  }

  /* ── Panneau ─────────────────────────────────────────────────────────── */
  _openPanel(s) {
    this._selected   = s.entity_id;
    this._editWeight = null;
    this._domPanel.innerHTML = "";
    this._domPanel.appendChild(this._buildPanel(s));
    requestAnimationFrame(() => {
      this._domOverlay.classList.add("open");
      this._domPanel.classList.add("open");
    });
    this._domGrid.querySelectorAll(".tt-spool").forEach(el =>
      el.classList.toggle("selected", el.dataset.eid === s.entity_id));
  }

  _closePanel() {
    this._selected = null; this._editWeight = null;
    this._domOverlay.classList.remove("open");
    this._domPanel.classList.remove("open");
    this._domGrid.querySelectorAll(".tt-spool").forEach(el => el.classList.remove("selected"));
  }

  _buildPanel(s) {
    const frag = document.createDocumentFragment();
    const w    = s.weight;
    const pct  = this._pct(w, s.capacity);
    const bc   = this._barColor(w, s.capacity);
    const col  = s.color_hex || "#888888";

    // ── 1. Hero compact horizontal (photo 78×78 + infos + jauge + badges sombres) ──
    const hero = document.createElement("div");
    hero.className = "tt-hero";
    hero.style.setProperty("--hero-col", col);

    const thumb = document.createElement("div");
    thumb.className = "tt-hero-thumb";
    if (s.img_url) {
      const img = document.createElement("img");
      img.src = s.img_url;
      img.onerror = () => { thumb.innerHTML = ""; thumb.style.background = this._colorBackground(s); };
      thumb.appendChild(img);
    } else {
      thumb.style.background = this._colorBackground(s);
    }
    hero.appendChild(thumb);

    const heroInfo = document.createElement("div");
    heroInfo.className = "tt-hero-info";

    const heroTop = document.createElement("div");
    heroTop.className = "tt-hero-top";
    const titleWrap = document.createElement("div");
    titleWrap.style.minWidth = "0";
    const nameParts = [s.material, s.series, s.brand, s.diameter ? s.diameter + " mm" : null].filter(Boolean).join(" · ");
    titleWrap.innerHTML = `
      <div class="tt-hero-name"><span class="tt-hero-sw" style="background:${this._colorBackground(s)}"></span><span class="lbl">${this._esc(s.name || this._t("Bobine"))}</span></div>
      <div class="tt-hero-sub">${this._esc(nameParts)}</div>`;

    const closeBtn = document.createElement("button");
    closeBtn.className = "tt-panel-close";
    closeBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><line x1="2" y1="2" x2="12" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="2" x2="2" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    closeBtn.addEventListener("click", () => this._closePanel());
    heroTop.append(titleWrap, closeBtn);
    heroInfo.appendChild(heroTop);

    const heroGauge = document.createElement("div");
    heroGauge.className = "tt-hero-gauge";
    heroGauge.innerHTML = `<div class="tt-hero-bar"><i id="tt-hero-bar" style="width:${pct}%;background:${bc}"></i></div><span class="tt-hero-w" id="tt-hero-w">${Math.round(w)} g</span>`;
    heroInfo.appendChild(heroGauge);

    const tagBar = document.createElement("div");
    tagBar.className = "tt-panel-tags";
    heroInfo.appendChild(tagBar);
    hero.appendChild(heroInfo);
    frag.appendChild(hero);
    // Remplissage initial des badges (partagé avec _refreshPanelTags)
    const _fillTags = (bar) => {
      bar.innerHTML = "";
      if (s.rack_name && !s.ams_entity) {
        const roomTag = document.createElement("span");
        roomTag.className = "tt-b-dark tt-b-loc";
        roomTag.textContent = this._roomText(s);
        bar.appendChild(roomTag);
      }
      if (s.loaded_in && !s.ams_entity) bar.appendChild(this._loadedTag(s));
      if (s.ams_entity && this._hass?.states[s.ams_entity]) {
        const amsTag = document.createElement("span");
        amsTag.className = "tt-b-dark tt-b-ams";
        amsTag.textContent = this._shortAmsName(s.ams_entity);
        bar.appendChild(amsTag);
      }
      if (s.is_refill)   { const b = document.createElement("span"); b.className = "tt-b-dark tt-b-ref"; b.textContent = this._t("Refill"); bar.appendChild(b); }
      if (s.is_recycled) { const b = document.createElement("span"); b.className = "tt-b-dark tt-b-ref"; b.textContent = "♻ " + this._t("Recyclé"); bar.appendChild(b); }
      const tb = document.createElement("span");
      tb.className = `tt-b-dark ${s.is_plus ? "tt-b-plus" : "tt-b-base"}`;
      tb.textContent = s.is_plus ? (s.tag_type || "TigerTag+") : (s.tag_type || "TigerTag");
      bar.appendChild(tb);
      if (s.has_twin) {
        const twinB = document.createElement("span");
        twinB.className = "tt-b-dark tt-b-twin";
        twinB.innerHTML = `<span style="width:10px;height:10px;display:inline-flex">${LINK_SVG}</span>2×RFID`;
        bar.appendChild(twinB);
      }
    };
    _fillTags(tagBar);

    // ── ZONE SCROLLABLE (onglets + contenu) ─────────────────────────────────
    const scrollZone = document.createElement("div");
    scrollZone.className = "tt-panel-scroll";

    // ── 2. Tabs SVG propres (Infos / Poids / Emplacement) ───────────────────
    const splitWrap = document.createElement("div");
    splitWrap.className = "tt-panel-split";
    splitWrap.style.cssText = "overflow:hidden";

    const SVG_INFO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    const SVG_WEIGHT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M5 8l7-5 7 5M3 16h6l-3-6-3 6zm12 0h6l-3-6-3 6z"/></svg>`;
    const SVG_LOC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

    const ALL_TABS = [
      { key: "info",     html: `${SVG_INFO}${this._t("Infos")}`,  show: this._config.showInfo     !== false },
      { key: "weight",   html: `${SVG_WEIGHT}${this._t("Poids")}`, show: this._config.showWeight   !== false },
      { key: "location", html: `${SVG_LOC}${this._t("Empl.")}`,   show: this._config.showLocation !== false },
    ];
    const visibleTabs = ALL_TABS.filter(t => t.show).length ? ALL_TABS.filter(t => t.show) : ALL_TABS;
    const defaultTabKey = this._config.defaultTab || "info";
    const defaultIdx    = Math.max(0, visibleTabs.findIndex(t => t.key === defaultTabKey));

    const toggleRow = document.createElement("div");
    toggleRow.className = "tt-tabs";

    const bodyInfo  = document.createElement("div"); bodyInfo.className  = "tt-tab-content"; bodyInfo.style.cssText  = "padding:12px;overflow:hidden;gap:12px";
    const bodyPoids = document.createElement("div"); bodyPoids.className = "tt-tab-content"; bodyPoids.style.cssText = "padding:12px;overflow:hidden";
    const bodyEmpl  = document.createElement("div"); bodyEmpl.className  = "tt-tab-content";

    const bodyByKey = { info: bodyInfo, weight: bodyPoids, location: bodyEmpl };
    const tabEls = [], bodyEls = [];

    const switchTab = (i) => {
      tabEls.forEach((t, j)  => t.classList.toggle("active", i === j));
      bodyEls.forEach((b, j) => { b.classList.toggle("active", i === j); b.style.display = (i === j) ? "flex" : "none"; });
    };

    visibleTabs.forEach((t, i) => {
      const btn = document.createElement("div");
      btn.className = "tt-tab" + (i === defaultIdx ? " active" : "");
      btn.innerHTML = t.html;
      btn.addEventListener("click", () => switchTab(i));
      toggleRow.appendChild(btn);
      tabEls.push(btn);
      const body = bodyByKey[t.key];
      body.style.display = (i === defaultIdx) ? "flex" : "none";
      if (i === defaultIdx) body.classList.add("active");
      bodyEls.push(body);
    });
    splitWrap.appendChild(toggleRow);

    // ── Contenu onglet Poids (boutons rapides + tare repliable) ─────────────
    const maxBrut = s.capacity + s.tare;
    const wBrut   = Math.round(w) + s.tare;

    const wBox = document.createElement("div");
    wBox.innerHTML = `
      <div class="tt-weight-top">
        <span class="tt-weight-val" id="tt-wval">${Math.round(w)} g</span>
        <span class="tt-weight-cap">/ ${s.capacity} g</span>
      </div>
      <div class="tt-w-bar"><div class="tt-w-bar-fill" id="tt-wbar" style="width:${pct}%;background:${bc}"></div></div>
      <input type="range" class="tt-range" id="tt-range" min="${s.tare}" max="${maxBrut}" step="1" value="${wBrut}" />
      <div class="tt-quick-row">
        <button type="button" class="tt-qbtn" data-d="-50">-50</button>
        <button type="button" class="tt-qbtn" data-d="-10">-10</button>
        <button type="button" class="tt-qbtn" data-d="10">+10</button>
        <button type="button" class="tt-qbtn" data-d="50">+50</button>
        <button type="button" class="tt-qbtn" data-set="full">${this._t("Pleine")}</button>
        <button type="button" class="tt-qbtn" data-set="empty">${this._t("Vide")}</button>
      </div>
      <div class="tt-weight-row2">
        <input type="number" class="tt-w-input" id="tt-winput" min="${s.tare}" max="${maxBrut}" step="1" value="${wBrut}" />
        <button class="tt-btn-save" id="tt-save">${this._t("Enregistrer")}</button>
      </div>
      <div class="tt-w-note" style="color:var(--tt-green);background:color-mix(in srgb,var(--tt-green) 8%,transparent);padding:6px 8px;border-radius:6px">
        <span id="tt-w-brut-val">${wBrut}</span> g − ${this._t("tare")} <span id="tt-w-tare-val">${s.tare}</span> g = <strong id="tt-w-net-val">${Math.round(w)}</strong> g ${this._t("net")}${s.has_twin ? " · 🔗 " + this._t("2 puces synchronisées") : ""}
      </div>
      <details class="tt-tare-details">
        <summary><span>⚙️ ${this._t("Support & Tare (Masterspool)")}</span><span id="tt-tare-sum">${s.tare} g ▾</span></summary>
        <div class="tt-tare-row">
          <span class="tt-tare-label">${this._t("Support :")}</span>
          <select class="tt-loc-sel" id="tt-container" style="flex:1;min-width:0">${this._containerOptions(s)}</select>
        </div>
        <div class="tt-tare-row">
          <span class="tt-tare-label">${this._t("Tare (g) :")}</span>
          <input type="number" class="tt-tare-input" id="tt-tare" min="0" max="2000" step="1"
            value="${s.tare_custom !== null ? s.tare_custom : s.tare_official}"
            placeholder="${s.tare_official || 0}" />
          <button class="tt-btn-tare" id="tt-tare-save">${this._t("Appliquer")}</button>
        </div>
        <div class="tt-w-note">${this._t("Tare officielle TigerTag : {n} g", { n: s.tare_official || 0 })}</div>
      </details>`;

    bodyPoids.appendChild(wBox);

    // Listeners poids
    const rng_   = wBox.querySelector("#tt-range");
    const winp_  = wBox.querySelector("#tt-winput");
    const saveB_ = wBox.querySelector("#tt-save");
    const tareI_ = wBox.querySelector("#tt-tare");
    const tSave_ = wBox.querySelector("#tt-tare-save");
    const wval_  = wBox.querySelector("#tt-wval");
    const wbar_  = wBox.querySelector("#tt-wbar");
    const hW_    = hero.querySelector("#tt-hero-w");
    const hBar_  = hero.querySelector("#tt-hero-bar");
    const tSum_  = wBox.querySelector("#tt-tare-sum");

    const updateDisplay = (brut, forceInput = false) => {
      const currentTare = s.tare;
      const currentMax  = s.capacity + currentTare;
      const b   = Math.round(Math.max(currentTare, Math.min(currentMax, Number(brut))));
      const net = Math.max(0, b - currentTare);
      const p   = this._pct(net, s.capacity);
      const c   = this._barColor(net, s.capacity);
      this._editWeight = net;
      if (wval_) wval_.textContent = net + " g";
      if (hW_)   hW_.textContent   = net + " g";
      if (wbar_) { wbar_.style.width = p + "%"; wbar_.style.background = c; }
      if (hBar_) { hBar_.style.width = p + "%"; hBar_.style.background = c; }
      if (rng_ && rng_ !== document.activeElement) {
        rng_.min = currentTare; rng_.max = currentMax; rng_.value = b;
      }
      if (forceInput && winp_) {
        winp_.min = currentTare; winp_.max = currentMax; winp_.value = b;
      }
      if (tSum_) tSum_.textContent = currentTare + " g ▾";
      const brutVal = wBox.querySelector("#tt-w-brut-val");
      const netVal  = wBox.querySelector("#tt-w-net-val");
      const tareVal = wBox.querySelector("#tt-w-tare-val");
      if (brutVal) brutVal.textContent = b;
      if (netVal)  netVal.textContent  = net;
      if (tareVal) tareVal.textContent = currentTare;
      return { b, net };
    };

    if (rng_) { rng_.min = s.tare; rng_.max = s.capacity + s.tare; rng_.value = wBrut; }

    wBox.querySelectorAll(".tt-qbtn").forEach(btn => {
      btn.addEventListener("click", () => {
        const cur = Number(winp_?.value) || (s.weight + s.tare);
        const target = btn.dataset.set === "full"
          ? s.capacity + s.tare
          : btn.dataset.set === "empty"
            ? s.tare
            : cur + Number(btn.dataset.d || 0);
        updateDisplay(target, true);
      });
    });

    if (rng_) rng_.addEventListener("input", e => {
      const b = Number(e.target.value);
      if (winp_ && winp_ !== document.activeElement) winp_.value = b;
      updateDisplay(b);
    });

    if (winp_) {
      winp_.addEventListener("input", e => {
        const v = e.target.value;
        const n = Number(v);
        if (!isNaN(n) && v !== "" && v !== "-") {
          updateDisplay(n);
          if (rng_ && rng_ !== document.activeElement) {
            rng_.value = Math.max(s.tare, Math.min(s.capacity + s.tare, n));
          }
        }
      });
      winp_.addEventListener("blur", e => {
        const currentTare = s.tare;
        const currentMax  = s.capacity + currentTare;
        const n = Number(e.target.value);
        const clamped = isNaN(n) ? currentTare : Math.max(currentTare, Math.min(currentMax, n));
        winp_.value = clamped;
        updateDisplay(clamped, false);
        if (rng_) { rng_.min = currentTare; rng_.max = currentMax; rng_.value = clamped; }
      });
    }

    if (saveB_) saveB_.addEventListener("click", async () => {
      const currentTare = s.tare;
      const currentMax  = s.capacity + currentTare;
      const brutRaw  = winp_ ? Number(winp_.value) : (s.weight + currentTare);
      const brutSafe = Math.max(currentTare, Math.min(currentMax, isNaN(brutRaw) ? currentTare : brutRaw));
      const net = Math.max(0, brutSafe - currentTare);
      updateDisplay(brutSafe, false);
      if (!this._hass) return;
      saveB_.disabled = true; saveB_.textContent = this._t("Sauvegarde…");
      try {
        await this._hass.callService("tigertag", "update_spool_weight", {
          uid: s.uid, weight: net, container_weight: 0,
        });
        s.weight = net;
        this._toast(this._t("Poids enregistré : {n} g", { n: net }), "ok");
      } catch(e) { this._fail("saveWeight", e); }
      finally { saveB_.disabled = false; saveB_.textContent = this._t("Enregistrer"); }
    });

    const saveTareAndResync = async () => {
      const v = parseInt(tareI_.value);
      if (isNaN(v)) return;
      tSave_.textContent = "…";
      try {
        await this._hass.callService("tigertag", "set_spool_tare", { uid: s.uid, tare: v });
        s.tare = v; s.tare_custom = v;
        const brutCurrent = winp_ ? Number(winp_.value) : (this._editWeight + v);
        updateDisplay(brutCurrent, true);
        if (rng_) { rng_.min = v; rng_.max = s.capacity + v; rng_.value = brutCurrent; }
        tSave_.textContent = this._t("Appliquer") + " ✓";
        setTimeout(() => { tSave_.textContent = this._t("Appliquer"); }, 1500);
      } catch(e) { this._fail("saveTare", e); tSave_.textContent = this._t("Appliquer"); }
    };
    if (tSave_) tSave_.addEventListener("click", saveTareAndResync);

    // Changer de support : la tare suit, le poids net reste
    const contSel_ = wBox.querySelector("#tt-container");
    if (contSel_) contSel_.addEventListener("change", async () => {
      const c = this._getContainers().find(x => x.id === contSel_.value);
      if (!c) return;
      contSel_.disabled = true;
      try {
        await this._hass.callService("tigertag", "set_spool_container", { uid: s.uid, container_id: c.id });
        const net = winp_ ? Math.max(0, Number(winp_.value) - s.tare) : s.weight;
        s.container_id = c.id; s.tare = s.tare_official = c.weight; s.tare_custom = null;
        tareI_.value = c.weight;
        updateDisplay(net + c.weight, true);
      } catch(e) { this._fail("setContainer", e); }
      finally { contSel_.disabled = false; }
    });

    // ── Contenu onglet Infos : températures + TD + détails copiables + liens ──
    if (s.nozzle_min || s.nozzle_max || s.bed_min || s.bed_max || s.dry_temp || s.td != null) {
      const dryTxt = s.dry_temp ? `${this._esc(s.dry_temp)} °C${s.dry_time ? " · " + this._esc(s.dry_time) + " h" : ""}` : (s.dry_time ? `${this._esc(s.dry_time)} h` : "");
      const tSec = document.createElement("div");
      tSec.innerHTML = `<div class="tt-section-label">${this._t("Paramètres d'impression")}</div>
        <div class="tt-temp-grid">
          ${(s.nozzle_min||s.nozzle_max)?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Buse")}</div><div class="tt-temp-val">${this._esc(s.nozzle_min||"?")}–${this._esc(s.nozzle_max||"?")} °C</div></div>`:""}
          ${(s.bed_min||s.bed_max)?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Plateau")}</div><div class="tt-temp-val">${this._esc(s.bed_min||"?")}–${this._esc(s.bed_max||"?")} °C</div></div>`:""}
          ${dryTxt?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Séchage")}</div><div class="tt-temp-val">${dryTxt}</div></div>`:""}
          ${s.td != null && s.td !== ""?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("TD (opacité)")}</div><div class="tt-temp-val">${this._esc(s.td)}</div></div>`:""}
        </div>`;
      bodyInfo.appendChild(tSec);
    }

    // Détails avec bouton Copier
    const detItems = [
      ["UID",      s.uid, true],
      ["SKU",      s.sku, true],
      [this._t("Barcode"),  s.barcode, true],
      [this._t("Diamètre"), s.diameter ? s.diameter + " mm" : null, false],
      [this._t("Série"),    s.series, false],
    ].filter(([, v]) => v);

    if (detItems.length) {
      const detSec = document.createElement("div");
      detSec.innerHTML = `<div class="tt-section-label">${this._t("Détails")}</div>`;
      const list = document.createElement("div");
      list.className = "tt-kv-list";
      detItems.forEach(([label, val, copyable]) => {
        const row = document.createElement("div");
        row.className = "tt-kv-row";
        row.innerHTML = `<span class="tt-kv-lbl">${this._esc(label)}</span><span class="tt-kv-val"><span>${this._esc(val)}</span></span>`;
        if (copyable) {
          const cb = document.createElement("button");
          cb.type = "button"; cb.className = "tt-copy-btn"; cb.textContent = this._t("Copier");
          cb.addEventListener("click", () => {
            navigator.clipboard?.writeText(String(val)).catch(() => {});
            this._toast(this._t("{label} copié", { label }), "ok");
          });
          row.querySelector(".tt-kv-val").appendChild(cb);
        }
        list.appendChild(row);
      });
      detSec.appendChild(list);
      bodyInfo.appendChild(detSec);
    }

    // Liens
    const links = [
      ["YouTube", s.link_youtube],
      ["MSDS",    s.link_msds],
      ["TDS",     s.link_tds],
      ["RoHS",    s.link_rohs],
      ["REACH",   s.link_reach],
      [this._t("Food"),    s.link_food],
    ].filter(([,v]) => v && v !== "--");

    if (links.length) {
      const linkSec = document.createElement("div");
      linkSec.innerHTML = `<div class="tt-section-label">${this._t("Liens")}</div>`;
      const linkRow = document.createElement("div");
      linkRow.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-top:4px";
      links.forEach(([label, url]) => {
        const a = document.createElement("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        a.style.cssText = "font-size:11px;font-weight:600;padding:4px 10px;border-radius:7px;border:1px solid var(--divider-color);background:var(--secondary-background-color);color:var(--tt-green);text-decoration:none";
        a.textContent = label;
        linkRow.appendChild(a);
      });
      linkSec.appendChild(linkRow);
      bodyInfo.appendChild(linkSec);
    }

    if (!s.nozzle_min && !s.nozzle_max && !s.bed_min && !s.bed_max && !s.dry_temp && !detItems.length && !links.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:12px;color:var(--secondary-text-color);padding:8px 0";
      empty.textContent = this._t("Aucune information disponible pour cette bobine.");
      bodyInfo.appendChild(empty);
    }

    // Peupler emplacement puis appendre dans l'ordre des tabs visibles
    if (visibleTabs.some(t => t.key === "location")) this._buildEmplacementTab(bodyEmpl, s);
    visibleTabs.forEach(t => splitWrap.appendChild(bodyByKey[t.key]));
    scrollZone.appendChild(splitWrap);

    frag.appendChild(scrollZone);
    return frag;
  }

  /* ── Actions ─────────────────────────────────────────────────────────── */
  async _saveWeight(s, btn) {
    const w = this._editWeight;
    if (w === null || !this._hass) return;
    if (btn) { btn.disabled = true; btn.textContent = this._t("Sauvegarde…"); }
    try {
      await this._hass.callService("tigertag", "update_spool_weight", {
        uid: s.uid, weight: w, container_weight: s.tare || 0,
      });
      this._editWeight = null;
    } catch(e) { this._fail("saveWeight", e); }
    finally { if (btn) { btn.disabled = false; btn.textContent = this._t("Enregistrer"); } }
  }

  async _saveTare(s, input, btn) {
    const v = parseInt(input.value);
    if (isNaN(v) || !this._hass) return;
    btn.textContent = "…";
    try {
      await this._hass.callService("tigertag", "set_spool_tare", {
        uid: s.uid, tare: v,
      });
      // Mise à jour immédiate de l'objet spool en mémoire
      // pour que _saveWeight utilise la nouvelle tare sans avoir à
      // fermer/rouvrir le panneau
      s.tare         = v;
      s.tare_custom  = v;
    } catch(e) { this._fail("saveTare", e); }
    finally { btn.textContent = this._t("Appliquer") + " ✓"; setTimeout(() => { btn.textContent = this._t("Appliquer"); }, 1500); }
  }

  async _setRack(s, rackId, level, position, depth = rackId ? (this._rackState?.depth || 0) : 0) {
    if (!this._hass) return;
    try {
      const data = { uid: s.uid, rack_id: rackId || null };
      if (level    !== undefined && level    !== null) data.level    = level;
      if (position !== undefined && position !== null) data.position = position;
      if (depth) data.depth = depth;
      await this._hass.callService("tigertag", "set_spool_rack", data);

      // ── Éjecter l'occupant actuel du slot si conflit ──────────────────
      if (rackId && level !== null && position !== null) {
        const occupant = this._getSlotOccupant(rackId, level, position, s.uid);
        if (occupant) {
          // Retirer l'occupant localement (le service Python le fait aussi côté Firestore)
          occupant.rack_id       = null;
          occupant.rack_name     = null;
          occupant.rack_level    = null;
          occupant.rack_position = null;
          this._refreshSpoolCard(occupant);
          // Si le twin de l'occupant est aussi dans la grille
          if (occupant.twin_uid) {
            const twin = this._allSpools().find(x => x.uid === occupant.twin_uid);
            if (twin) {
              twin.rack_id = null; twin.rack_name = null;
              twin.rack_level = null; twin.rack_position = null;
              this._refreshSpoolCard(twin);
            }
          }
        }
      }

      // ── Mettre à jour la bobine courante ──────────────────────────────
      s.rack_id       = rackId || null;
      s.rack_name     = rackId ? this._getRackName(rackId) : null;
      s.rack_level    = level    ?? null;
      s.rack_position = position ?? null;
      s.rack_depth    = depth;
      // Le service vide aussi l'emplacement AMS, rangement comme retrait
      s.ams_entity = s.loaded_in = s.loaded_from = null;
      // Propagation twin
      if (s.twin_uid) {
        const twin = this._allSpools().find(x => x.uid === s.twin_uid);
        if (twin) {
          twin.rack_id = s.rack_id; twin.rack_name = s.rack_name;
          twin.rack_level = s.rack_level; twin.rack_position = s.rack_position;
          twin.rack_depth = s.rack_depth;
          twin.ams_entity = s.ams_entity;
          this._refreshSpoolCard(twin);
        }
      }

      this._refreshPanelTags(s);
      this._refreshSpoolCard(s);
      return true;
    } catch(e) { this._fail("setRack", e); return false; }
  }

  async _setAms(s, entityId) {
    const newAms = entityId === "—" ? null : entityId;
    if (!this._hass) return;

    if (newAms) {
      if (this._refuseOffline(newAms)) return false;
      const data = { uid: s.uid, tray_entity_id: newAms };
      if (this._amsState?.profile?.tray_info_idx) {
        data.tray_info_idx = this._amsState.profile.tray_info_idx;
        data.profile_name  = this._amsState.profile.name;
      }   // sinon HA reprend le dernier profil utilisé sur cette imprimante
      try {
        await this._hass.callService("tigertag", "set_bambu_ams_filament", data);

        // Éjecter l'occupant actuel de ce slot AMS
        const amsOccupant = this._allSpools().find(
          sp => sp.ams_entity === newAms && sp.uid !== s.uid && sp.uid !== s.twin_uid
        );
        if (amsOccupant) {
          amsOccupant.ams_entity = null;
          this._refreshSpoolCard(amsOccupant);
          if (amsOccupant.twin_uid) {
            const ot = this._allSpools().find(x => x.uid === amsOccupant.twin_uid);
            if (ot) { ot.ams_entity = null; this._refreshSpoolCard(ot); }
          }
        }

        s.ams_entity = newAms;

        // Le service a déjà retiré la bobine du rack : rappeler set_spool_rack effacerait l'AMS
        s.rack_id = null; s.rack_name = null;
        s.rack_level = null; s.rack_position = null;

        // Propagation twin
        if (s.twin_uid) {
          const twin = this._allSpools().find(x => x.uid === s.twin_uid);
          if (twin) {
            twin.ams_entity = s.ams_entity;
            twin.rack_id = null; twin.rack_name = null;
            twin.rack_level = null; twin.rack_position = null;
            this._refreshSpoolCard(twin);
          }
        }

        this._refreshPanelTags(s);
        this._refreshSpoolCard(s);
        this._refreshEmplacementTab(s);
        return true;
      } catch(e) { this._fail("setAms", e); return false; }

    } else {
      try {
        await this._hass.callService("tigertag", "set_spool_rack", { uid: s.uid, rack_id: null });
        s.ams_entity = null;
        if (s.twin_uid) {
          const twin = this._allSpools().find(x => x.uid === s.twin_uid);
          if (twin) { twin.ams_entity = null; this._refreshSpoolCard(twin); }
        }
        this._refreshPanelTags(s);
        this._refreshSpoolCard(s);
        this._refreshEmplacementTab(s);
      } catch(e) { this._fail("removeAms", e); }
    }
  }

  /* Emplacement d'imprimante, comme en vue Racks : la bobine TigerTag, sinon ce qu'annonce l'imprimante. */
  _paintTraySlot(slot, tiger, isCurrent) {
    const a       = this._hass?.states?.[slot.dataset.slotEid]?.attributes || {};
    const hex     = String(a.color || "").replace(/^#/, "").slice(0, 6);
    const printed = !tiger && !!a.type && a.type !== "Empty" && /^[0-9a-f]{6}$/i.test(hex);
    const hasRfid = printed && /[1-9a-f]/i.test(a.tag_uid || "");
    const pct     = a.remain >= 0 ? a.remain : tiger ? Math.round(this._pct(tiger.weight, tiger.capacity)) : null;
    const chip    = "position:absolute;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;background:rgba(0,0,0,.62);color:#fff";
    const mid     = "left:50%;transform:translateX(-50%)";
    const type    = tiger ? tiger.material : a.type;

    slot.style.border = isCurrent ? "2px solid var(--tt-cyan)" : "0.5px solid var(--divider-color)";
    slot.innerHTML = (!tiger && !printed
      ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--secondary-text-color)">${this._t("Vide")}</div>`
      : (tiger?.img_url && this._rackViewStyle === "photo"
          ? `<img src="${this._esc(tiger.img_url)}" alt="" style="width:100%;height:100%;object-fit:cover;background:#fff;display:block">`
          : `<div style="position:absolute;bottom:0;width:100%;height:${pct ?? 100}%;background:${tiger ? this._colorBackground(tiger) : "#" + hex}"></div>`)
        + (type ? `<span style="${chip};${mid};top:5px">${this._esc(type.slice(0, 5))}</span>` : "")
        + (pct !== null ? `<span style="${chip};${mid};bottom:4px">${pct}%</span>` : ""))
      + (a.active ? `<span style="${chip};top:2px;right:2px;color:#6ee7b7">▶</span>` : "");

    const [, , name, badge] = slot.parentElement.children;
    name.textContent = tiger ? (tiger.name || "—") : printed ? (a.name || a.type) : "—";
    const [bg, fg, label] = tiger
      ? (tiger.is_plus ? ["#fff3e0", "#bf360c", "TigerTag+"] : ["#e8f5e9", "#1b5e20", "TigerTag"])
      : hasRfid ? ["#f3e5f5", "#6a1b9a", "Bambu Lab"] : ["", "var(--secondary-text-color)", "—"];
    badge.style.background = bg;
    badge.style.color = fg;
    badge.textContent = label;
  }

  _refreshEmplacementTab(s) {
    // La bobine et sa jumelle viennent de bouger : hass.states n'est pas encore à jour pour elles
    const moved = new Set([s.uid, s.twin_uid].filter(Boolean));
    (this._domPanel || this._contentEl)?.querySelectorAll("[data-slot-eid]").forEach(slot => {
      const eid = slot.dataset.slotEid;
      const isCurrent = eid === s.ams_entity;
      delete slot.dataset.slotSelected;
      this._paintTraySlot(slot,
        isCurrent ? s : this._allSpools().find(sp => sp.ams_entity === eid && !moved.has(sp.uid)), isCurrent);
    });
  }

  // Retourne la bobine occupant le slot (rackId, level, position), ou null
  // Exclut la bobine s elle-même (et son twin) pour éviter les faux positifs
  _getSlotOccupant(rackId, level, position, excludeUid = null) {
    if (!rackId || level === null || position === null) return null;
    const spools = this._allSpools();
    for (const sp of spools) {
      if (sp.rack_id !== rackId) continue;
      if (sp.rack_level !== level || sp.rack_position !== position) continue;
      if ((sp.rack_depth || 0) !== (this._rackState?.depth || 0)) continue;
      if (excludeUid && (sp.uid === excludeUid || sp.uid === this._getTwinUid(excludeUid))) continue;
      return sp;
    }
    return null;
  }

  // Retourne le twin_tag_uid d'une bobine depuis _allSpools
  _getTwinUid(uid) {
    const sp = this._allSpools().find(s => s.uid === uid);
    return sp?.twin_uid || null;
  }

  // Force la mise à jour de la carte grille d'une bobine spécifique
  // sans recréer toute la grille — appelé après une action locale (_setRack, _setAms)
  _refreshSpoolCard(s) {
    if (!this._domGrid) return;
    const el = this._domGrid.querySelector(`[data-uid="${s.uid}"]`);
    if (!el) return;
    const thr     = 250;
    const newEl   = this._spoolCard(s, thr);
    const newHash = s.uid + ":" + (s.weight||0) + ":" + (s.rack_id||"") + ":" + (s.rack_level??"") + ":" + (s.rack_position??"") + ":" + (s.ams_entity||"");
    newEl.dataset.uid      = s.uid;
    newEl.dataset.cardHash = newHash;
    el.dataset.cardHash    = newHash; // mettre à jour le hash de l'ancien aussi
    this._domGrid.replaceChild(newEl, el);
  }

  _refreshPanelTags(s) {
    const tagBar = this._domPanel?.querySelector(".tt-panel-tags");
    if (!tagBar) return;
    tagBar.innerHTML = "";
    if (s.rack_name && !s.ams_entity) {
      const r = document.createElement("span");
      r.className = "tt-b-dark tt-b-loc"; r.textContent = this._roomText(s);
      tagBar.appendChild(r);
    }
    if (s.loaded_in && !s.ams_entity) tagBar.appendChild(this._loadedTag(s));
    if (s.ams_entity && this._hass?.states[s.ams_entity]) {
      const a = document.createElement("span");
      a.className = "tt-b-dark tt-b-ams";
      a.textContent = this._shortAmsName(s.ams_entity);
      tagBar.appendChild(a);
    }
    if (s.is_refill)   { const b = document.createElement("span"); b.className = "tt-b-dark tt-b-ref"; b.textContent = this._t("Refill"); tagBar.appendChild(b); }
    if (s.is_recycled) { const b = document.createElement("span"); b.className = "tt-b-dark tt-b-ref"; b.textContent = "♻ " + this._t("Recyclé"); tagBar.appendChild(b); }
    const t = document.createElement("span");
    t.className = `tt-b-dark ${s.is_plus ? "tt-b-plus" : "tt-b-base"}`;
    t.textContent = s.is_plus ? (s.tag_type || "TigerTag+") : (s.tag_type || "TigerTag");
    tagBar.appendChild(t);
    if (s.has_twin) {
      const tw = document.createElement("span");
      tw.className = "tt-b-dark tt-b-twin";
      tw.innerHTML = `<span style="width:10px;height:10px;display:inline-flex">${LINK_SVG}</span>2×RFID`;
      tagBar.appendChild(tw);
    }
  }

  async _pushToAms(s) {
    if (!s.ams_entity || !this._hass) return;
    try {
      await this._hass.callService("tigertag", "set_bambu_ams_filament", {
        uid: s.uid, tray_entity_id: s.ams_entity,
      });
    } catch(e) { this._fail("pushToAms", e); }
  }

  /* ── Utils ───────────────────────────────────────────────────────────── */
  /* ── Onglet Emplacement ─────────────────────────────────────────────────── */
  _buildEmplacementTab(container, s) {
    container.style.padding       = "12px";
    container.style.flexDirection = "column";
    container.style.gap           = "14px";

    // État interne de l'onglet — reset à chaque ouverture
    this._amsState = { tray: null, profile: null, uid: s.uid, spool: s };
    this._rackState = { rack_id: s.rack_id || null, level: s.rack_level ?? null, position: s.rack_position ?? null, depth: s.rack_depth || 0 };

    // ── Sélecteur direct 3 choix : [ 📦 Rack | 🖨️ AMS | 🚫 Retirer ] ──
    const locSeg = document.createElement("div");
    locSeg.className = "tt-loc-seg3";
    const initMode = s.ams_entity ? "ams" : s.rack_id ? "rack" : "rack";
    const modeBtns = {};
    for (const [mKey, mLbl] of [["rack", this._t("📦 Rack")], ["ams", this._t("🖨️ AMS/IMP")], ["none", this._t("🚫 Retirer")]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = mKey === initMode ? "active" : "";
      b.textContent = mLbl;
      locSeg.appendChild(b);
      modeBtns[mKey] = b;
    }
    container.appendChild(locSeg);

    const noneSec = document.createElement("div");
    noneSec.className = "tt-loc-none-box";
    noneSec.style.display = "none";
    const whereTxt = s.ams_entity ? this._shortAmsName(s.ams_entity) : (s.rack_name ? this._roomText(s) : this._t("aucun emplacement"));
    noneSec.innerHTML = `<div>${this._t("Emplacement actuel :")} <b>${this._esc(whereTxt)}</b>.<br>${this._t("Retirer la bobine la placera dans « Non rangées ».")}</div>`;
    const btnClearLoc = document.createElement("button");
    btnClearLoc.type = "button";
    btnClearLoc.className = "tt-btn-save";
    btnClearLoc.style.cssText = "width:100%;background:#f59e0b;color:#111827";
    btnClearLoc.textContent = this._t("Retirer de l'emplacement");
    // Applique le déplacement puis reconstruit l'onglet avec le nouvel emplacement
    const moveTo = async (btn, message, ...slot) => {
      btn.disabled = true;
      if (await this._setRack(s, ...slot)) {
        this._toast(message, "ok");
        container.replaceChildren();
        this._buildEmplacementTab(container, s);
      } else btn.disabled = false;
    };
    btnClearLoc.addEventListener("click", () => moveTo(btnClearLoc, this._t("Bobine retirée"), null, null, null));
    noneSec.appendChild(btnClearLoc);

    // Deuxième choix : la place de rack que la bobine a quittée pour l'imprimante
    const home = s.loaded_from, homeRack = home && this._getRacks()[home.rackId];
    if (homeRack) {
      const depth = home.depth || 0;
      const name = this._roomText({
        rack_id: home.rackId, rack_name: homeRack.name,
        rack_level: home.level, rack_position: home.position, rack_depth: depth,
      });
      const taken = this._allSpools().some(o => o.rack_id === home.rackId
        && o.rack_level === home.level && o.rack_position === home.position && (o.rack_depth || 0) === depth);
      const btnHome = document.createElement("button");
      btnHome.type = "button";
      btnHome.className = "tt-btn-save";
      btnHome.style.cssText = "width:100%;margin-top:8px" + (taken ? ";opacity:.4;cursor:default" : "");
      btnHome.disabled = taken;
      btnHome.textContent = this._t(taken ? "Place d'origine occupée : {slot}" : "Remettre à sa place : {slot}", { slot: name });
      btnHome.addEventListener("click", () => moveTo(
        btnHome, this._t("{name} rangée", { name: s.name }), home.rackId, home.level, home.position, depth));
      noneSec.appendChild(btnHome);
    }

    // ══════════════════════════════════════════════════════
    // SECTION RACK
    // ══════════════════════════════════════════════════════
    const racks       = this._getRacks();
    const racksSorted = Object.values(racks).sort((a,b) => (a.order||0) - (b.order||0));

    const rackSec = document.createElement("div");
    rackSec.id = "tt-rack-sec";

    const rackLabel = document.createElement("div");
    rackLabel.className = "tt-section-label";
    rackLabel.textContent = this._t("Rack de stockage");
    rackSec.appendChild(rackLabel);

    // Sélecteur du rack
    const rackSel = document.createElement("select");
    rackSel.className = "tt-loc-sel";
    rackSel.style.width = "100%";
    rackSel.innerHTML = `<option value="">${this._t("— Non placée —")}</option>` +
      racksSorted.map(r =>
        `<option value="${r.id}"${s.rack_id === r.id ? " selected" : ""}>${this._esc(r.name)}</option>`
      ).join("");
    rackSec.appendChild(rackSel);

    // Sélecteurs rangée + colonne (visibles seulement si rack sélectionné)
    const rackPosRow = document.createElement("div");
    rackPosRow.style.cssText = "display:flex;gap:8px;margin-top:8px";
    rackPosRow.id = "tt-rack-pos-row";

    // Sélecteur rangée
    const levelWrap = document.createElement("div");
    levelWrap.style.flex = "1";
    const levelLabel = document.createElement("div");
    levelLabel.style.cssText = "font-size:10px;color:var(--secondary-text-color);margin-bottom:3px";
    levelLabel.textContent = this._t("Rangée");
    const levelSel = document.createElement("select");
    levelSel.className = "tt-loc-sel";
    levelSel.style.width = "100%";
    levelSel.id = "tt-rack-level";
    levelWrap.appendChild(levelLabel);
    levelWrap.appendChild(levelSel);

    // Sélecteur position
    const posWrap = document.createElement("div");
    posWrap.style.flex = "1";
    const posLabel = document.createElement("div");
    posLabel.style.cssText = "font-size:10px;color:var(--secondary-text-color);margin-bottom:3px";
    posLabel.textContent = this._t("Colonne");
    const posSel = document.createElement("select");
    posSel.className = "tt-loc-sel";
    posSel.style.width = "100%";
    posSel.id = "tt-rack-position";
    posWrap.appendChild(posLabel);
    posWrap.appendChild(posSel);

    rackPosRow.appendChild(levelWrap);
    rackPosRow.appendChild(posWrap);

    // Sélecteur profondeur (racks à plusieurs rangs seulement)
    const depthWrap = document.createElement("div");
    depthWrap.style.flex = "1";
    const depthLabel = document.createElement("div");
    depthLabel.style.cssText = posLabel.style.cssText;
    depthLabel.textContent = this._t("Profondeur");
    const depthSel = document.createElement("select");
    depthSel.className = "tt-loc-sel";
    depthSel.style.width = "100%";
    depthWrap.append(depthLabel, depthSel);
    rackPosRow.appendChild(depthWrap);
    rackSec.appendChild(rackPosRow);

    // Déclaré ici pour être accessible depuis fillRackPos (avant la def du bouton)
    let _refreshAssignBtn = () => {};

    // Remplit les sélecteurs rangée/colonne selon le rack choisi
    // Avec indicateur vert (libre) / rouge (occupé) par position
    const fillRackPos = (rackId, depth) => {
      const rack = racks[rackId];
      levelSel.innerHTML = "";
      posSel.innerHTML   = "";

      if (!rack) {
        rackPosRow.style.display = "none";
        this._rackState.level    = null;
        this._rackState.position = null;
        return;
      }

      rackPosRow.style.display = "flex";

      const nbDepth = rack.depth_count ?? 1;
      const curDepth = depth ?? (s.rack_id === rackId ? (s.rack_depth || 0) : 0);
      this._rackState.depth = curDepth;
      depthWrap.style.display = nbDepth > 1 ? "" : "none";
      depthSel.innerHTML = Array.from({ length: nbDepth }, (_, i) =>
        `<option value="${i}"${i === curDepth ? " selected" : ""}>${i ? i + 1 : this._t("Devant")}</option>`).join("");

      // Construire un index d'occupation : {level: {position: uid}}
      const occupied = {};
      for (const sp of this._allSpools()) {
        if (sp.rack_id !== rackId) continue;
        if (sp.uid === s.uid || sp.uid === s.twin_uid) continue; // ignorer soi-même
        if ((sp.rack_depth || 0) !== this._rackState.depth) continue;
        const lv = sp.rack_level;
        const po = sp.rack_position;
        if (lv === null || lv === undefined || po === null || po === undefined) continue;
        if (!occupied[lv]) occupied[lv] = {};
        occupied[lv][po] = sp.uid;
      }

      // Niveau  : lettre  (0 → "A", 1 → "B" …)
      // Position : chiffre (0 → "1", 1 → "2" …)
      const levelLabel_human = i => this._levelName(rack, i);
      const posLabel_human   = i => this._positionName(rack, i);

      // Slot actuel : mis à jour après chaque assignation via s (objet muté)
      const getCurLevel = () => (s.rack_id === rackId) ? s.rack_level    : null;
      const getCurPos   = () => (s.rack_id === rackId) ? s.rack_position : null;
      const isCurDepth  = () => (s.rack_depth || 0) === this._rackState.depth;

      const updatePosSel = (level) => {
        posSel.innerHTML = "";
        const nbPos = rack.position_count ?? 5;
        for (let i = 0; i < nbPos; i++) {
          const isCurrent  = (level === getCurLevel() && i === getCurPos() && isCurDepth()); // slot actuel de cette bobine
          const isOccupied = !!(occupied[level] && occupied[level][i] !== undefined);
          // 🔵 = emplacement actuel de cette bobine  🔴 = pris par une autre  🟢 = libre
          const dot = isCurrent ? "🔵" : isOccupied ? "🔴" : "🟢";
          const o   = document.createElement("option");
          o.value   = i;
          o.textContent = `${dot} ${posLabel_human(i)}`;
          if (isCurrent) o.selected = true;
          posSel.appendChild(o);
        }
        this._rackState.position = parseInt(posSel.value);
        if (typeof _refreshAssignBtn === "function") _refreshAssignBtn();
      };

      // Niveaux : lettres A, B, C…
      const nbLevels = rack.level_count ?? 1;
      for (let i = 0; i < nbLevels; i++) {
        const o = document.createElement("option");
        o.value = i;
        o.textContent = levelLabel_human(i);  // 0→A, 1→B …
        if (s.rack_level === i && s.rack_id === rackId) o.selected = true;
        levelSel.appendChild(o);
      }

      // Init positions selon niveau sélectionné
      const initLevel = s.rack_id === rackId && s.rack_level !== null ? s.rack_level : parseInt(levelSel.value);
      updatePosSel(initLevel);

      // Recalculer les positions quand le niveau change
      levelSel.onchange = e => {
        const lv = parseInt(e.target.value);
        this._rackState.level = lv;
        updatePosSel(lv);
      };

      // Mettre à jour l'état local
      this._rackState.level    = parseInt(levelSel.value);
      this._rackState.position = parseInt(posSel.value);
    };

    // Init avec le rack actuel
    const initRackId = s.rack_id || "";
    fillRackPos(initRackId);
    if (!initRackId) rackPosRow.style.display = "none";
    // _refreshAssignBtn sera défini juste après — on l'appellera via un timer micro
    // pour être sûr que la closure est prête (ordre de déclaration JS)

    // Changement de rang : on reconstruit les listes avec l'occupation de ce rang
    depthSel.addEventListener("change", () => {
      const depth = parseInt(depthSel.value);
      const level = levelSel.value, position = posSel.value;
      fillRackPos(rackSel.value, depth);
      levelSel.value = level;
      levelSel.dispatchEvent(new Event("change"));
      posSel.value = position;
      posSel.dispatchEvent(new Event("change"));
    });

    // Listeners rack
    rackSel.addEventListener("change", e => {
      const rid = e.target.value || null;
      this._rackState.rack_id = rid;
      fillRackPos(rid || "");
      // Rack sélectionné → cacher AMS
    });

    // Note : le listener levelSel est géré dans fillRackPos (met à jour posSel dynamiquement)
    posSel.addEventListener("change", e => {
      this._rackState.position = e.target.value !== "" ? parseInt(e.target.value) : null;
    });

    container.appendChild(rackSec);

    // ══════════════════════════════════════════════════════
    // SECTION AMS
    // ══════════════════════════════════════════════════════
    const amsSec = document.createElement("div");
    amsSec.id = "tt-ams-sec";

    const trays = this._getBambuTrayEntities();

    if (!trays.length) {
      const noAms = document.createElement("div");
      noAms.style.cssText = "font-size:12px;color:var(--secondary-text-color)";
      noAms.textContent = this._t("Aucune imprimante Bambu détectée");
      amsSec.appendChild(noAms);
    } else {
      const amsLabel = document.createElement("div");
      amsLabel.className = "tt-section-label";
      amsLabel.textContent = this._t("Emplacement AMS / Imprimante");
      amsSec.appendChild(amsLabel);

      // ── Étape 1 : sélecteur imprimante ──
      const printers    = [...new Set(trays.map(e => this._printerName(e.entity_id)))];
      const isOffline   = p => this._trayOffline(trays.find(t => this._printerName(t.entity_id) === p)?.entity_id);
      const initPrinter = s.ams_entity ? this._printerName(s.ams_entity) : printers.find(p => !isOffline(p)) || printers[0];

      const pSel = document.createElement("select");
      pSel.className = "tt-loc-sel";
      pSel.style.width = "100%";
      printers.forEach(p => {
        const o = document.createElement("option");
        o.value = p; o.textContent = this._slotInfo(trays.find(t => this._printerName(t.entity_id) === p).entity_id).printer
          + (isOffline(p) ? ` (${this._t("Hors ligne")})` : "");
        if (p === initPrinter) o.selected = true;
        pSel.appendChild(o);
      });
      amsSec.appendChild(pSel);

      // ── Étape 2 : sélecteur AMS / Externe (caché jusqu'à imprimante choisie) ──
      const amsGroupRow = document.createElement("div");
      amsGroupRow.id = "tt-ams-group-row";
      amsGroupRow.style.marginTop = "8px";

      const getAmsGroups = (printer) => {
        const groups = {};
        trays.filter(e => this._printerName(e.entity_id) === printer).forEach(e => {
          const m = e.entity_id.match(/ams_(\d+)/i);
          const g = m ? `AMS ${m[1]}` : "Externe";
          if (!groups[g]) groups[g] = [];
          groups[g].push(e);
        });
        return groups;
      };

      const amsSel = document.createElement("select");
      amsSel.className = "tt-loc-sel";
      amsSel.style.width = "100%";
      amsSel.id = "tt-ams-group-sel";

      const fillAmsSel = (printer) => {
        amsSel.innerHTML = "";
        const groups = getAmsGroups(printer);
        Object.keys(groups).forEach(g => {
          const o = document.createElement("option");
          o.value = g; o.textContent = g === "Externe" ? this._t("Externe") : this._slotInfo(groups[g][0].entity_id).unit;
          amsSel.appendChild(o);
        });
        if (s.ams_entity) {
          const m = s.ams_entity.match(/ams_(\d+)/i);
          const sg = m ? `AMS ${m[1]}` : "Externe";
          amsSel.value = sg;
        }
      };
      fillAmsSel(initPrinter);
      amsGroupRow.appendChild(amsSel);
      amsSec.appendChild(amsGroupRow);

      // ── Étape 3 : grille des slots (cachée jusqu'à AMS choisi) ──
      const slotsDiv = document.createElement("div");
      slotsDiv.id = "tt-ams-slots";
      slotsDiv.style.marginTop = "10px";

      const renderSlots = (printer, amsGroup) => {
        slotsDiv.innerHTML = "";
        const groups = getAmsGroups(printer);
        const items  = groups[amsGroup] || [];
        const isExt  = amsGroup === "Externe";

        const grid = document.createElement("div");
        const colCount = isExt ? 1 : 4;
        grid.style.cssText = `display:grid;grid-template-columns:repeat(${colCount},1fr);gap:6px`;
        if (isExt) { grid.style.maxWidth = "25%"; grid.style.margin = "0 auto"; }

        items.forEach(e => {
          const col = document.createElement("div");
          col.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer";
          if (this._trayOffline(e.entity_id)) col.style.opacity = ".55";

          const lbl = document.createElement("div");
          lbl.style.cssText = "font-size:10px;font-weight:500;color:var(--secondary-text-color)";
          lbl.textContent = this._slotInfo(e.entity_id).slot || "Ext.";

          const slot = document.createElement("div");
          slot.dataset.slotEid = e.entity_id;
          slot.style.cssText = "width:100%;border-radius:6px;height:80px;position:relative;overflow:hidden;background:var(--secondary-background-color)";

          const name = document.createElement("div");
          name.style.cssText = "font-size:9px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;color:var(--primary-text-color)";

          const badge = document.createElement("div");
          badge.style.cssText = "font-size:8px;padding:1px 4px;border-radius:3px;white-space:nowrap";

          col.appendChild(lbl); col.appendChild(slot);
          col.appendChild(name); col.appendChild(badge);
          this._paintTraySlot(slot, this._allSpools().find(sp => sp.ams_entity === e.entity_id), e.entity_id === s.ams_entity);

          // Clic slot → sélectionner + activer le bouton Assigner
          col.addEventListener("click", () => {
            if (this._refuseOffline(e.entity_id)) return;
            slotsDiv.querySelectorAll("[data-slot-selected]").forEach(el => {
              el.style.border = "0.5px solid var(--divider-color)";
              delete el.dataset.slotSelected;
            });
            slot.style.border = "2px solid var(--tt-green)";
            slot.dataset.slotSelected = "1";
            this._amsState.tray = e.entity_id;
            // Rack = vider
            rackSel.value = "";
            this._rackState.rack_id = null;
            rackPosRow.style.display = "none";
            // Activer bouton
            _refreshAssignBtn();
            // Charger profils
            this._loadProfilesForPrinter(pSel.value, s, container);
          });

          grid.appendChild(col);
        });
        slotsDiv.appendChild(grid);
      };

      // Init slots
      renderSlots(initPrinter, amsSel.value || Object.keys(getAmsGroups(initPrinter))[0]);

      // Changement d'imprimante → refill AMS sel + re-render slots
      pSel.addEventListener("change", e => {
        fillAmsSel(e.target.value);
        renderSlots(e.target.value, amsSel.value);
        this._amsState.tray = null;
        _refreshAssignBtn();
        setTimeout(() => this._loadProfilesForPrinter(e.target.value, s, container), 50);
      });

      // Changement AMS/Externe → re-render slots
      amsSel.addEventListener("change", e => {
        renderSlots(pSel.value, e.target.value);
        this._amsState.tray = null;
        _refreshAssignBtn();
      });

      amsSec.appendChild(slotsDiv);
    }
      container.appendChild(amsSec);
      container.appendChild(noneSec);

    // ══════════════════════════════════════════════════════
    // SECTION PROFIL FILAMENT
    // ══════════════════════════════════════════════════════
    const profileSec = document.createElement("div");
    profileSec.id = "tt-profile-sec";
    profileSec.innerHTML = `<div class="tt-section-label">${this._t("Profil filament Bambu")}</div>
      <div id="tt-profile-list" style="font-size:11px;color:var(--secondary-text-color)">
        ${this._t("Sélectionne un emplacement pour charger les profils")}
      </div>`;
    container.appendChild(profileSec);

      // Seul l'onglet actif compte pour le bouton « Assigner »
      let locMode = initMode;

      const applyLocMode = (mode) => {
        Object.entries(modeBtns).forEach(([k, b]) => b.classList.toggle("active", k === mode));
        rackSec.style.display = mode === "rack" ? "" : "none";
        amsSec.style.display  = mode === "ams"  ? "" : "none";
        profileSec.style.display = mode === "ams" ? "" : "none";
        locMode = mode;
        noneSec.style.display = mode === "none" ? "" : "none";
        if (mode === "rack" && !rackSel.value && racksSorted.length) {
          rackSel.value = racksSorted[0].id;
          rackSel.dispatchEvent(new Event("change"));
        }
        _refreshAssignBtn();
      };
      Object.entries(modeBtns).forEach(([k, b]) => b.addEventListener("click", () => applyLocMode(k)));
      applyLocMode(initMode);

    // ══════════════════════════════════════════════════════
    // BOUTON ASSIGNER UNIQUE
    // ══════════════════════════════════════════════════════
    const validateBtn = document.createElement("button");
    validateBtn.className = "tt-btn-save";
    validateBtn.style.cssText = "width:100%;margin-top:10px";
    validateBtn.id = "tt-validate-btn";
    validateBtn.textContent = this._t("Assigner");

    const isRackReady = () => locMode === "rack" && rackSel.value && this._rackState.level !== null && this._rackState.position !== null;
    const isAmsReady  = () => locMode === "ams" && !!this._amsState.tray;

    // Bobine déjà dans le slot affiché, aucun autre choisi : le bouton renvoie son profil
    const isResend    = () => locMode === "ams" && s.ams_entity
      && (!this._amsState.tray || this._amsState.tray === s.ams_entity)
      && !!amsSec.querySelector(`[data-slot-eid="${s.ams_entity}"]`);

    // Indique si le slot rack actuellement sélectionné est occupé par une autre bobine
    const isSlotOccupied = () => {
      if (!isRackReady()) return false;
      return !!this._getSlotOccupant(
        this._rackState.rack_id,
        this._rackState.level,
        this._rackState.position,
        s.uid
      );
    };

    // Mise à jour visuelle du bouton Assigner selon disponibilité du slot
    _refreshAssignBtn = () => {
      const ok       = isRackReady() || isAmsReady() || isResend();
      const occupied = isRackReady() && isSlotOccupied();
      validateBtn.disabled      = !ok;
      validateBtn.style.opacity = ok ? "1" : "0.4";
      validateBtn.style.cursor  = ok ? "pointer" : "default";
      if (occupied) {
        // Slot pris : bouton orange avec avertissement
        validateBtn.textContent       = this._t("⚠️ Assigner (remplacer)");
        validateBtn.style.background  = "var(--warning-color, #f4a100)";
        validateBtn.style.color       = "#fff";
        validateBtn.style.borderColor = "var(--warning-color, #f4a100)";
      } else {
        validateBtn.textContent       = this._t(isResend() ? "Renvoyer le profil" : "Assigner");
        validateBtn.style.background  = "";
        validateBtn.style.color       = "";
        validateBtn.style.borderColor = "";
      }
    };

    // Init couleur bouton immédiatement
    _refreshAssignBtn();

    rackSel.addEventListener("change",  _refreshAssignBtn);
    levelSel.addEventListener("change", _refreshAssignBtn);
    posSel.addEventListener("change",   _refreshAssignBtn);

    validateBtn.addEventListener("click", async () => {
      const resend = isResend();
      validateBtn.disabled = true;
      validateBtn.textContent = this._t("Envoi…");
      if (resend) {
        if (await this._setAms(s, s.ams_entity)) {
          this._toast(this._t(this._hass.states[s.ams_entity]?.attributes.empty
            ? "Emplacement vide : le profil partira dès que l'imprimante verra la bobine"
            : "Profil envoyé à l'imprimante"), "ok");
        }
        _refreshAssignBtn();
        return;
      }
      try {
        if (isRackReady()) {
          // Rack prioritaire — efface AMS si nécessaire puis assigne au rack
          await this._setRack(
            s,
            this._rackState.rack_id,
            this._rackState.level,
            this._rackState.position
          );
        } else if (isAmsReady()) {
          // Assigner à l'AMS seulement si aucun rack sélectionné
          await this._setAms(s, this._amsState.tray);
        }
        validateBtn.textContent = this._t("Assigné") + " ✓";
        // Mettre à jour les selects : ancien slot → vert, nouveau → rouge
        fillRackPos(this._rackState.rack_id || "");
        setTimeout(() => { validateBtn.textContent = this._t("Assigner"); }, 1800);
      } catch(e) {
        this._fail("assign", e);
        validateBtn.textContent = this._t("Erreur");
        setTimeout(() => { validateBtn.textContent = this._t("Assigner"); }, 1800);
      } finally {
        validateBtn.disabled = false;
        _refreshAssignBtn();
      }
    });
    container.appendChild(validateBtn);

    // Charger les profils si déjà dans un AMS
    // Note : on ne pré-remplit PAS _amsState.tray ici pour que isAmsReady()
    // reste false tant que l'utilisateur n'a pas explicitement cliqué un slot.
    // Ainsi, sélectionner un rack + niveau + position prend la priorité.
    if (s.ams_entity) {
      const firstPrinter = this._printerName(s.ams_entity);
      setTimeout(() => this._loadProfilesForPrinter(firstPrinter, s, container), 150);
    }
  }


  _renderTempSection(container, s, overrideTemps) {
    // overrideTemps = {nozzle_min, nozzle_max, bed_min, bed_max, dry_temp, dry_time}
    const nm  = overrideTemps?.nozzle_min  ?? s.nozzle_min;
    const nM  = overrideTemps?.nozzle_max  ?? s.nozzle_max;
    const bm  = overrideTemps?.bed_min     ?? s.bed_min;
    const bM  = overrideTemps?.bed_max     ?? s.bed_max;
    const dt  = overrideTemps?.dry_temp    ?? s.dry_temp;
    const dth = overrideTemps?.dry_time    ?? s.dry_time;

    if (!nm && !nM && !bm && !bM && !dt) { container.innerHTML = ""; return; }

    container.innerHTML = `<div class="tt-section-label" style="margin-top:8px">${this._t("Paramètres d'impression")}</div>
      <div class="tt-temp-grid">
        ${(nm||nM)?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Buse")}</div><div class="tt-temp-val">${nm||"?"}–${nM||"?"} °C</div></div>`:""}
        ${(bm||bM)?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Plateau")}</div><div class="tt-temp-val">${bm||"?"}–${bM||"?"} °C</div></div>`:""}
        ${dt?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Séchage")}</div><div class="tt-temp-val">${dt} °C</div></div>`:""}
        ${dth?`<div class="tt-temp-chip"><div class="tt-temp-lbl">${this._t("Durée séchage")}</div><div class="tt-temp-val">${dth} h</div></div>`:""}
      </div>`;
  }

  /* ── Profils filament Bambu ─────────────────────────────────────────────── */

  /* Le dossier « user » de Bambu Studio contient un fichier par profil et par imprimante. */
  _importProfiles(done) {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.webkitdirectory = true;
    input.onchange = async () => {
      const keys = ["name", "filament_id", "compatible_printers", "filament_type", "filament_vendor",
        "nozzle_temperature_range_low", "nozzle_temperature_range_high", "hot_plate_temp"];
      const files = [...input.files].filter(f => f.name.toLowerCase().endsWith(".json") && f.size < 1e6);
      const read = await Promise.all(files.map(f => f.text().then(JSON.parse).catch(() => null)));
      // Sans code « P… », c'est une copie d'un profil standard : l'imprimante ne la distingue pas
      const profiles = read.filter(p => /^P\w{1,7}$/.test(p?.filament_id || ""))
        .map(p => Object.fromEntries(keys.filter(k => k in p).map(k => [k, p[k]])));
      if (!profiles.length) { this._toast(this._t("Aucun profil perso avec son propre code dans ce dossier"), "info"); return; }
      try {
        await this._hass.callService("tigertag", "import_bambu_profiles", { profiles });
        this._toast(this._t("Profils perso importés : {n}", { n: new Set(profiles.map(p => p.filament_id)).size }), "ok");
        done();
      } catch (e) { this._fail("importProfiles", e); }
    };
    // Un navigateur ne laisse pas choisir le dossier d'ouverture : on copie le chemin à coller.
    // execCommand : l'API clipboard est absente quand HA est ouvert en http.
    const tmp = document.createElement("textarea");
    tmp.value = STUDIO_PROFILES_DIR;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand("copy");
    tmp.remove();
    input.click();
  }

  async _loadProfilesForPrinter(printerName, s, container) {
    this._profilePrinter = printerName;
    const profileList = container.querySelector ? container.querySelector("#tt-profile-list") : null;
    if (profileList) profileList.innerHTML = `<span style="color:var(--secondary-text-color)">${this._t("Chargement des profils…")}</span>`;

    const trays = this._getBambuTrayEntities()
      .filter(e => this._printerName(e.entity_id) === printerName);
    if (!trays.length || !this._hass) {
      if (profileList) profileList.textContent = this._t("Aucun tray trouvé pour {name}", { name: printerName });
      return;
    }

    // Récupérer le device_id du premier tray de cette imprimante
    let deviceId = null;
    try {
      const reg = await this._hass.connection.sendMessagePromise({
        type: "config/entity_registry/list",
      });
      // reg peut être un tableau ou un objet {entities: [...]}
      const list = Array.isArray(reg) ? reg : (reg?.entities || []);
      const entry = list.find(e => e.entity_id === trays[0].entity_id);
      deviceId = entry?.device_id || null;
      if (!deviceId) console.warn("[TigerTag] device_id introuvable pour", trays[0].entity_id, "dans", list.length, "entrées");
    } catch(e) { this._fail("entity_registry", e); }

    if (!deviceId) {
      // Fallback : utiliser la table interne directement
      if (profileList) profileList.innerHTML = `<span style="color:var(--secondary-text-color)">${this._t("Profils génériques (device_id introuvable)")}</span>`;
      await this._hass.callService("tigertag", "fetch_bambu_profiles", {
        device_id: "fallback_" + printerName.toLowerCase(),
        uid: s.uid,
      });
      // Utiliser le premier résultat disponible
      await new Promise(r => setTimeout(r, 800));
      const updated = Object.values(this._hass.states)
        .find(e => e.entity_id === "sensor.tigertag_statistiques");
      const allBp = updated?.attributes?.bambu_profiles || {};
      const anyProfiles = Object.values(allBp)[0]?.profiles;
      if (anyProfiles) { this._renderProfileList(profileList, anyProfiles, s, container); return; }
      if (profileList) profileList.textContent = this._t("Impossible de charger les profils");
      return;
    }

    // Vérifier le cache dans sensor.tigertag_statistiques
    const statsSensor = Object.values(this._hass.states)
      .find(e => e.entity_id === "sensor.tigertag_statistiques");
    const cached = statsSensor?.attributes?.bambu_profiles?.[deviceId];
    // Utiliser le cache uniquement si les profils ont été scorés pour cette bobine précise
    if (cached && cached.uid === s.uid) {
      this._renderProfileList(profileList, cached.profiles || [], s, container);
      return;
    }

    // Appeler le service Python
    try {
      await this._hass.callService("tigertag", "fetch_bambu_profiles", {
        device_id: deviceId, uid: s.uid,
      });
      // Polling : attendre que le sensor se mette à jour (max 5s)
      for (let i = 0; i < 10; i++) {
        await new Promise(r => setTimeout(r, 500));
        const updated = Object.values(this._hass.states)
          .find(e => e.entity_id === "sensor.tigertag_statistiques");
        const p = updated?.attributes?.bambu_profiles?.[deviceId];
        if (p) { this._renderProfileList(profileList, p.profiles || [], s, container); return; }
      }
      if (profileList) profileList.textContent = this._t("Aucun profil reçu — vérifier ha-bambulab");
    } catch(e) {
      this._fail("fetchProfiles", e);
      if (profileList) profileList.textContent = this._t("Erreur lors du chargement");
    }
  }

  _renderProfileList(container, profiles, s, tabContainer) {
    if (!container) return;
    if (!profiles.length) {
      container.textContent = this._t("Aucun profil disponible");
      return;
    }
    container.innerHTML = "";

    // Trié par HA pour cette imprimante : dernier profil utilisé en tête, puis les recommandés
    const ordered = profiles;
    const savedIdx = profiles.find(p => p.saved)?.tray_info_idx || null;

    // Dropdown avec idx affiché
    const sel = document.createElement("select");
    sel.className = "tt-loc-sel";
    sel.style.width = "100%";

    ordered.forEach((p, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      const isSaved = savedIdx && p.tray_info_idx === savedIdx;
      const isTop   = i === 0 && !isSaved;
      const label   = p.name || p.tray_info_idx || this._t("Inconnu");
      const idx     = p.tray_info_idx || "";
      const suffix  = isSaved ? " 💾" : (isTop ? " ★" : "");
      opt.textContent = `${p.custom ? "👤 " : ""}${label} (${idx})${suffix}`;
      sel.appendChild(opt);
    });
    container.appendChild(sel);

    // Note explicative
    const note = document.createElement("div");
    note.style.cssText = "font-size:10px;color:var(--secondary-text-color);margin-top:3px";
    const noteText = savedIdx
      ? this._t("💾 = dernier profil utilisé · ★ = recommandé pour {name}", { name: `${s.material||""} ${s.series||""}` })
      : this._t("★ = recommandé pour {name}", { name: `${s.material||""} ${s.series||""}` });
    note.textContent = noteText;
    container.appendChild(note);

    const imp = document.createElement("button");
    imp.className = "tt-btn-tare";
    imp.style.marginTop = "6px";
    imp.textContent = this._t("Importer mes profils Bambu Studio");
    imp.onclick = () => this._importProfiles(() => this._loadProfilesForPrinter(this._profilePrinter, s, tabContainer));
    const help = document.createElement("div");
    help.style.cssText = note.style.cssText;
    help.textContent = this._t("Le chemin est copié au clic : colle-le (Ctrl+V) dans la barre d'adresse de la fenêtre. {path}", { path: STUDIO_PROFILES_DIR });
    container.append(imp, help);

    // Listener changement profil
    const onProfileChange = (idx) => {
      const p = ordered[parseInt(idx)];
      if (!p) return;
      this._amsState.profile = p;
      const tempSec = tabContainer?.querySelector("#tt-temp-section")
        || this._domPanel?.querySelector("#tt-temp-section");
      if (tempSec) {
        this._renderTempSection(tempSec, s, {
          nozzle_min: parseInt(p.nozzle_temp_min) || null,
          nozzle_max: parseInt(p.nozzle_temp_max) || null,
          bed_min:    parseInt(p.bed_temp)         || null,
          dry_temp:   parseInt(p.drying_temp)      || null,
          dry_time:   parseInt(p.drying_time)      || null,
        });
      }
    };

    sel.addEventListener("change", e => onProfileChange(e.target.value));

    // Sélectionner le profil par défaut et mettre à jour les températures
    this._amsState.profile = ordered[0];
    onProfileChange(0);
  }

  /* Panneau AMS intégré dans les onglets du panneau principal */

  _shortAmsName(entityId) { return entityId ? this._slotInfo(entityId).label : entityId; }
  _pct(w,c)      { return Math.round(Math.max(0, Math.min(100, w/(c||1000)*100))); }
  _barColor(w,c) {
    const p = this._pct(w,c);
    return p>50?"var(--success-color,#1D9E75)":p>20?"var(--warning-color,#BA7517)":"var(--error-color,#E24B4A)";
  }
  _colorDiv(s,cls) {
    const d = document.createElement("div");
    d.className = cls; d.style.background = s.color_hex+"33";
    d.innerHTML = `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" opacity=".25"><circle cx="20" cy="20" r="15" stroke="var(--primary-text-color)" stroke-width="1.5"/><path d="M13 20L20 13L27 20L20 27Z" stroke="var(--primary-text-color)" stroke-width="1.5" fill="none"/></svg>`;
    return d;
  }
  _lowThreshold() {
    const st = this._hass?.states?.["sensor.tigertag_statistiques"];
    const v = Number(st?.attributes?.low_stock_threshold);
    return Number.isFinite(v) ? v : 250;
  }

  _esc(s) {
    return String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  }
}

customElements.define("tigertag-card", TigerTagCard);

/* ══════════════════════════════════════════════════════════════════════════
   Éditeur visuel Lovelace — TigerTagCardEditor
   Affiché dans l'UI d'édition de carte de HA quand on clique "Modifier"
   ══════════════════════════════════════════════════════════════════════════ */

const EDITOR_CSS = `
:host { display: block; font-family: var(--primary-font-family, sans-serif); }
* { box-sizing: border-box; margin: 0; padding: 0; }

.ed-form { display: flex; flex-direction: column; gap: 18px; padding: 4px 0; }

.ed-field { display: flex; flex-direction: column; gap: 5px; }
.ed-label {
  font-size: 11px; font-weight: 500; color: var(--secondary-text-color);
  text-transform: uppercase; letter-spacing: .05em;
}
.ed-input {
  height: 36px; padding: 0 10px; font-size: 13px;
  border-radius: 8px; border: 1px solid var(--divider-color);
  background: var(--card-background-color); color: var(--primary-text-color);
  outline: none; transition: border-color .15s; width: 100%;
}
.ed-input:focus { border-color: #1D9E75; }

/* Sélecteur de vue — boutons radio visuels */
.ed-view-group { display: flex; gap: 6px; }
.ed-view-btn {
  flex: 1; height: 56px; border-radius: 8px;
  border: 1px solid var(--divider-color); background: var(--card-background-color);
  color: var(--secondary-text-color); cursor: pointer;
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 5px; font-size: 11px;
  transition: all .12s; user-select: none;
}
.ed-view-btn:hover { border-color: #1D9E75; color: #1D9E75; }
.ed-view-btn.active { border: 2px solid #1D9E75; color: #1D9E75; background: color-mix(in srgb, #1D9E75 8%, transparent); }
.ed-view-btn svg { width: 18px; height: 18px; }

/* Toggle NFC */
.ed-toggle-row {
  display: flex; align-items: center; justify-content: space-between;
  background: var(--secondary-background-color);
  border-radius: 8px; padding: 10px 12px;
}
.ed-toggle-label { font-size: 13px; color: var(--primary-text-color); }
.ed-toggle-sub   { font-size: 11px; color: var(--secondary-text-color); margin-top: 2px; }

.ed-toggle {
  position: relative; width: 40px; height: 22px; flex-shrink: 0;
}
.ed-toggle input { opacity: 0; width: 0; height: 0; position: absolute; }
.ed-toggle-track {
  position: absolute; inset: 0; border-radius: 11px;
  background: var(--divider-color); transition: background .2s; cursor: pointer;
}
.ed-toggle input:checked + .ed-toggle-track { background: #1D9E75; }
.ed-toggle-thumb {
  position: absolute; top: 3px; left: 3px;
  width: 16px; height: 16px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3);
  transition: transform .2s; pointer-events: none;
}
.ed-toggle input:checked ~ .ed-toggle-thumb { transform: translateX(18px); }

.ed-hint { font-size: 11px; color: var(--secondary-text-color); line-height: 1.4; }
`;

class TigerTagCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
  }

  _t(fr, vars) { return ttTranslate(DICT, this._hass, fr, vars); }

  set hass(hass) {
    this._hass = hass;
    if (this.shadowRoot.firstChild && ttLang(hass) !== this._lang) this._render();
  }

  setConfig(cfg) {
    const tabs = cfg.tabs || {};
    this._config = {
      ...cfg,
      title:         cfg.title         || "",
      default_view:  cfg.default_view  || "grid",
      panel_mode:    cfg.panel_mode    || "drawer",
      nfc_selection: cfg.nfc_selection !== false,
      show_qr:       cfg.show_qr === true,
      tabs: {
        info:     tabs.info     !== false,
        weight:   tabs.weight   !== false,
        location: tabs.location !== false,
      },
      default_tab: cfg.default_tab || "info",
    };
    this._render();
  }

  _fire(partial) {
    // Merger le partial dans la config complète puis émettre
    this._config = { ...this._config, ...partial };
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config },
      bubbles: true,
      composed: true,
    }));
  }

  _render() {
    this._lang = ttLang(this._hass);
    const style = document.createElement("style");
    style.textContent = EDITOR_CSS;

    const form = document.createElement("div");
    form.className = "ed-form";

    // ── Titre ──────────────────────────────────────────────────────────────
    const titleField = document.createElement("div");
    titleField.className = "ed-field";
    titleField.innerHTML = `<div class="ed-label">${this._t("Titre de la carte")}</div>`;
    const titleInput = document.createElement("input");
    titleInput.className = "ed-input";
    titleInput.type = "text";
    titleInput.placeholder = this._t("TigerTag (laisser vide pour masquer)");
    titleInput.value = this._config.title || "";
    titleInput.addEventListener("input", e => {
      this._config = { ...this._config, title: e.target.value || null };
      this._fire(this._config);
    });
    titleField.appendChild(titleInput);
    form.appendChild(titleField);

    // ── Vue par défaut ─────────────────────────────────────────────────────
    const viewField = document.createElement("div");
    viewField.className = "ed-field";
    viewField.innerHTML = `<div class="ed-label">${this._t("Vue par défaut")}</div>`;

    const viewGroup = document.createElement("div");
    viewGroup.className = "ed-view-group";

    const makeViewBtn = (value, label, svgPath) => {
      const btn = document.createElement("button");
      btn.className = "ed-view-btn" + (this._config.default_view === value ? " active" : "");
      btn.type = "button";
      btn.innerHTML = `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6">${svgPath}</svg><span>${label}</span>`;
      btn.addEventListener("click", () => {
        viewGroup.querySelectorAll(".ed-view-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this._config = { ...this._config, default_view: value };
        this._fire(this._config);
      });
      return btn;
    };

    const btnGrid = makeViewBtn(
      "grid", this._t("Grille"),
      `<rect x="1" y="1" width="6" height="6" rx="1"/>
       <rect x="11" y="1" width="6" height="6" rx="1"/>
       <rect x="1" y="11" width="6" height="6" rx="1"/>
       <rect x="11" y="11" width="6" height="6" rx="1"/>`
    );
    const btnTable = makeViewBtn(
      "table", this._t("Tableau"),
      `<rect x="1" y="1" width="16" height="4" rx="1"/>
       <rect x="1" y="7" width="16" height="4" rx="1"/>
       <rect x="1" y="13" width="16" height="4" rx="1"/>`
    );
    const btnRacks = makeViewBtn(
      "racks", this._t("Racks"),
      `<rect x="1" y="1" width="16" height="16" rx="1.5"/>
       <line x1="1" y1="6.5" x2="17" y2="6.5"/>
       <line x1="1" y1="12" x2="17" y2="12"/>
       <line x1="6.5" y1="1" x2="6.5" y2="17"/>
       <line x1="12" y1="1" x2="12" y2="17"/>`
    );
    viewGroup.appendChild(btnGrid);
    viewGroup.appendChild(btnTable);
    viewGroup.appendChild(btnRacks);
    viewField.appendChild(viewGroup);
    form.appendChild(viewField);

    // ── Mode d'ouverture du détail bobine (latéral / centré) ───────────────
    const panelModeField = document.createElement("div");
    panelModeField.className = "ed-field";
    panelModeField.innerHTML = `<div class="ed-label">${this._t("Affichage du détail d'une bobine")}</div>`;
    const panelModeGroup = document.createElement("div");
    panelModeGroup.className = "ed-view-group";
    const makeModeBtn = (value, label, svgPath) => {
      const btn = document.createElement("button");
      btn.className = "ed-view-btn" + ((this._config.panel_mode || "drawer") === value ? " active" : "");
      btn.type = "button";
      btn.innerHTML = `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6">${svgPath}</svg><span>${label}</span>`;
      btn.addEventListener("click", () => {
        panelModeGroup.querySelectorAll(".ed-view-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this._config = { ...this._config, panel_mode: value };
        this._fire(this._config);
      });
      return btn;
    };
    panelModeGroup.appendChild(makeModeBtn(
      "drawer", this._t("Panneau latéral"),
      `<rect x="1" y="2" width="16" height="14" rx="2"/><rect x="10" y="2" width="7" height="14" rx="1.5" fill="currentColor" fill-opacity=".22"/>`
    ));
    panelModeGroup.appendChild(makeModeBtn(
      "modal", this._t("Fenêtre centrée"),
      `<rect x="1" y="2" width="16" height="14" rx="2" stroke-opacity=".4"/><rect x="4" y="4" width="10" height="10" rx="2" fill="currentColor" fill-opacity=".22"/>`
    ));
    panelModeField.appendChild(panelModeGroup);
    form.appendChild(panelModeField);

    // ── Sélection NFC ──────────────────────────────────────────────────────
    const nfcField = document.createElement("div");
    nfcField.className = "ed-field";
    nfcField.innerHTML = `<div class="ed-label">${this._t("Application TigerHome NFC")}</div>`;

    const toggleRow = document.createElement("div");
    toggleRow.className = "ed-toggle-row";

    const toggleLabels = document.createElement("div");
    toggleLabels.innerHTML = `
      <div class="ed-toggle-label">${this._t("Sélection automatique via NFC")}</div>
      <div class="ed-toggle-sub">${this._t("Scanner une puce ouvre automatiquement la bobine dans la carte")}</div>`;

    const toggleWrap = document.createElement("label");
    toggleWrap.className = "ed-toggle";
    toggleWrap.title = this._t("Activer / désactiver la sélection NFC");

    const toggleInput = document.createElement("input");
    toggleInput.type = "checkbox";
    toggleInput.checked = this._config.nfc_selection !== false;

    const toggleTrack = document.createElement("div");
    toggleTrack.className = "ed-toggle-track";
    const toggleThumb = document.createElement("div");
    toggleThumb.className = "ed-toggle-thumb";

    toggleInput.addEventListener("change", e => {
      this._config = { ...this._config, nfc_selection: e.target.checked };
      this._fire(this._config);
    });

    toggleWrap.appendChild(toggleInput);
    toggleWrap.appendChild(toggleTrack);
    toggleWrap.appendChild(toggleThumb);

    toggleRow.appendChild(toggleLabels);
    toggleRow.appendChild(toggleWrap);
    nfcField.appendChild(toggleRow);

    const hint = document.createElement("div");
    hint.className = "ed-hint";
    hint.textContent = this._t("Désactiver si tu as plusieurs cartes TigerHome sur le même tableau de bord et que tu ne veux pas qu'elles réagissent toutes en même temps au scan NFC.");
    nfcField.appendChild(hint);

    // ── Bouton QR code ─────────────────────────────────────────────────────
    const qrToggleRow = document.createElement("div");
    qrToggleRow.className = "ed-toggle-row";
    qrToggleRow.style.marginTop = "8px";

    const qrLabels = document.createElement("div");
    qrLabels.innerHTML = `
      <div class="ed-toggle-label">${this._t("Bouton QR code")}</div>
      <div class="ed-toggle-sub">${this._t("Affiche l'icône QR dans la barre d'outils pour configurer l'app TigerHome NFC")}</div>`;

    const qrToggleWrap = document.createElement("label");
    qrToggleWrap.className = "ed-toggle";
    qrToggleWrap.title = this._t("Afficher / masquer le bouton QR code");

    const qrToggleInput = document.createElement("input");
    qrToggleInput.type = "checkbox";
    qrToggleInput.checked = this._config.show_qr === true;

    const qrTrack = document.createElement("div"); qrTrack.className = "ed-toggle-track";
    const qrThumb = document.createElement("div"); qrThumb.className = "ed-toggle-thumb";

    qrToggleInput.addEventListener("change", e => {
      this._config = { ...this._config, show_qr: e.target.checked };
      this._fire(this._config);
    });

    qrToggleWrap.appendChild(qrToggleInput);
    qrToggleWrap.appendChild(qrTrack);
    qrToggleWrap.appendChild(qrThumb);
    qrToggleRow.appendChild(qrLabels);
    qrToggleRow.appendChild(qrToggleWrap);
    nfcField.appendChild(qrToggleRow);

    form.appendChild(nfcField);

    // ── Onglets du panneau détail ──────────────────────────────────────────
    const tabsField = document.createElement("div");
    tabsField.className = "ed-field";
    tabsField.innerHTML = `<div class="ed-label">${this._t("Onglets dans le panneau détail")}</div>`;

    const tabsDef = [
      { key: "info",     label: "ℹ " + this._t("Infos"),       sub: this._t("Températures, détails, liens") },
      { key: "weight",   label: "⚖ " + this._t("Poids"),       sub: this._t("Slider, saisie manuelle, tare") },
      { key: "location", label: "📍 " + this._t("Emplacement"), sub: this._t("Rack de stockage, AMS Bambu Lab") },
    ];

    const tabsGrid = document.createElement("div");
    tabsGrid.style.cssText = "display:flex;flex-direction:column;gap:6px";

    const rebuildDefaultSel = () => {
      defSel.innerHTML = "";
      tabsDef.forEach(({ key, label }) => {
        if (this._config.tabs[key] === false) return;
        const opt = document.createElement("option");
        opt.value = key; opt.textContent = label;
        if (key === this._config.default_tab) opt.selected = true;
        defSel.appendChild(opt);
      });
      const opts = [...defSel.options].map(o => o.value);
      if (!opts.includes(this._config.default_tab)) {
        this._config.default_tab = opts[0] || "info";
        defSel.value = this._config.default_tab;
      }
    };

    tabsDef.forEach(({ key, label, sub }) => {
      const row = document.createElement("div");
      row.className = "ed-toggle-row";

      const labels = document.createElement("div");
      labels.innerHTML = `<div class="ed-toggle-label">${label}</div>
        <div class="ed-toggle-sub">${sub}</div>`;

      const tog = document.createElement("label");
      tog.className = "ed-toggle";
      const inp = document.createElement("input");
      inp.type = "checkbox"; inp.checked = this._config.tabs[key] !== false;
      const track = document.createElement("div"); track.className = "ed-toggle-track";
      const thumb = document.createElement("div"); thumb.className = "ed-toggle-thumb";
      tog.appendChild(inp); tog.appendChild(track); tog.appendChild(thumb);

      inp.addEventListener("change", e => {
        this._config.tabs[key] = e.target.checked;
        // Empêcher de tout décocher
        const checked = tabsDef.filter(t => this._config.tabs[t.key] !== false);
        if (!checked.length) { inp.checked = true; this._config.tabs[key] = true; }
        rebuildDefaultSel();
        this._fire(this._config);
      });

      row.appendChild(labels);
      row.appendChild(tog);
      tabsGrid.appendChild(row);
    });

    tabsField.appendChild(tabsGrid);
    form.appendChild(tabsField);

    // ── Onglet par défaut ──────────────────────────────────────────────────
    const defaultTabField = document.createElement("div");
    defaultTabField.className = "ed-field";
    defaultTabField.innerHTML = `<div class="ed-label">${this._t("Onglet ouvert par défaut")}</div>`;

    const defSel = document.createElement("select");
    defSel.style.cssText = "height:36px;padding:0 10px;font-size:13px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);outline:none;width:100%;cursor:pointer";
    defSel.addEventListener("change", e => {
      this._config.default_tab = e.target.value;
      this._fire(this._config);
    });

    const defHint = document.createElement("div");
    defHint.className = "ed-hint";
    defHint.textContent = this._t("L'onglet affiché en premier à l'ouverture du panneau détail.");

    defaultTabField.appendChild(defSel);
    defaultTabField.appendChild(defHint);
    form.appendChild(defaultTabField);

    // Init options (après que defSel soit dans le DOM et tabsDef disponible)
    rebuildDefaultSel();

    this.shadowRoot.replaceChildren(style, form);
  }
}

customElements.define("tigertag-card-editor", TigerTagCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type:"tigertag-card", name:"TigerTag Card", description:ttTranslate(DICT, null, "Gestion inventaire filaments TigerTag"), preview:false });
console.info(`%c TigerTag Card %c v${VERSION} `,"background:#1D9E75;color:#fff;font-weight:500;padding:2px 6px;border-radius:3px 0 0 3px","background:#eee;color:#333;padding:2px 6px;border-radius:0 3px 3px 0");
