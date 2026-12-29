// node tests/offline_printer.test.mjs : une imprimante injoignable reste dans la vue Racks, sans chargement possible
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const www = new URL("../custom_components/tigertag/www/", import.meta.url).href;
registerHooks({ resolve: (s, c, next) => next(s.startsWith("/tigertag_static/") ? www + s.slice(17) : s, c) });
const cards = {};
Object.assign(globalThis, {
  window: globalThis,
  HTMLElement: class {},
  customElements: { get: k => cards[k], define: (k, v) => { cards[k] = v; } },
});
await import("../custom_components/tigertag/tigertag-card.js");

const P2S = "sensor.p2s_ams_1_emplacement_1", GHOST = "sensor.p2s_ams_2_emplacement_1", A1 = "sensor.a1_externalspool_bobine_externe";
const live = { tag_uid: "0", tray_uuid: "0" };
const tray = translation_key => ({ platform: "bambu_lab", translation_key });
const states = Object.fromEntries([
  [P2S, "Empty", live], [GHOST, "unavailable", {}], [A1, "unavailable", { restored: true }],
  ["sensor.a1_emplacement_actif", "unavailable", {}], ["sensor.autre_external", "unavailable", {}],
].map(([entity_id, state, attributes]) => [entity_id, { entity_id, state, attributes }]));
const card = Object.create(cards["tigertag-card"].prototype);
card._hass = { states, entities: {
  [P2S]: tray("tray"), [GHOST]: tray("tray"), [A1]: tray("external_spool"),
  "sensor.a1_emplacement_actif": tray("active_tray"), "sensor.autre_external": { platform: "mqtt" },
} };
const ids = () => card._getBambuTrayEntities().map(e => e.entity_id).sort();
assert.deepEqual(ids(), [A1, P2S], "A1 gardée ; ni emplacement virtuel, ni ancien AMS d'une imprimante en ligne");
assert.equal(card._trayOffline(A1), true);
assert.equal(card._trayOffline(P2S), false);

const toasts = [], calls = [];
card._t = t => t;
card._toast = (m, kind) => toasts.push(kind);
card._allSpools = () => [{ uid: "X" }];
card._hass.callService = async (...a) => { calls.push(a); };
await card._dropSpoolToAms("X", A1);
assert.equal(await card._setAms({ uid: "X" }, A1), false);
assert.deepEqual([toasts, calls], [["err", "err"], []], "refus annoncé, rien n'est envoyé");

states[A1] = { entity_id: A1, state: "Empty", attributes: live };
assert.deepEqual(ids(), [A1, P2S]);
assert.equal(card._trayOffline(A1), false, "de retour en ligne");
delete card._hass.entities;
assert.deepEqual(ids(), [A1, P2S], "registre absent : détection par attributs");
console.log("OK");
