// node tests/stock_card.test.mjs : la carte Achats & Stock se redessine quand la photo ou la couleur d'une bobine change
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const www = new URL("../custom_components/tigertag/www/", import.meta.url).href;
registerHooks({ resolve: (s, c, next) => next(s.startsWith("/tigertag_static/") ? www + s.slice(17) : s, c) });
const cards = {};
Object.assign(globalThis, {
  window: globalThis,
  customElements: { get: k => cards[k], define: (k, v) => { cards[k] = v; } },
  HTMLElement: class {
    attachShadow() {
      let html = "";
      const owner = this;
      this.draws = 0;
      this.shadowRoot = { get innerHTML() { return html; }, set innerHTML(v) { html = v; owner.draws++; }, querySelectorAll: () => [] };
    }
  },
});
await import("../custom_components/tigertag/tigertag-stock-card.js");
const hass = (img, color = "#112233") => ({ language: "fr", states: {
  "sensor.tigertag_a_racheter": { state: "1", attributes: { products: [{ name: "Rosa3D PLA Rouge", in_stock: 0, min: 1, missing: 1 }] } },
  "sensor.tigertag_x": { state: "500", attributes: { uid: "X", brand: "Rosa3D", material: "PLA", color_name: "Rouge", color_hex: color, img_url: img } },
} });
const card = new cards["tigertag-stock-card"]();
card.setConfig({});
card.hass = hass("https://exemple.test/a.png");
assert.match(card.shadowRoot.innerHTML, /a\.png/);
card.hass = hass("https://exemple.test/a.png");
assert.equal(card.draws, 1, "rien n'a changé : pas de nouveau rendu");
card.hass = hass("https://exemple.test/b.png");
assert.match(card.shadowRoot.innerHTML, /b\.png/);
card.hass = hass(null, "#445566");
assert.match(card.shadowRoot.innerHTML, /#445566/);
console.log("OK");
