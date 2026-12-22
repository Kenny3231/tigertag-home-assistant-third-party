// node tests/i18n_check.mjs : chaque dictionnaire couvre les 11 langues, mêmes clés, mêmes {variables}
import { readdirSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
const dir = fileURLToPath(new URL("../custom_components/tigertag/www/i18n/", import.meta.url));
const { LANGS } = await import(pathToFileURL(dir + "i18n.js"));
const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
let bad = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith(".js") && f !== "i18n.js")) {
  const { default: d } = await import(pathToFileURL(dir + f));
  for (const l of LANGS) for (const k of Object.keys(d.en))
    if (!d[l]?.[k] || vars(d[l][k]) !== vars(k)) { bad++; console.log(f, l, k); }
  console.log(f, Object.keys(d.en).length, "clés");
}
process.exit(bad ? 1 : 0);
