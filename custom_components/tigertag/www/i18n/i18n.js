// Traduction des cartes : la chaîne française sert de clé, la langue suit celle de Home Assistant.
export const LANGS = ["en", "de", "es", "it", "nl", "pl", "pt-BR", "pt", "ru", "tr", "zh-Hans"];

export function ttLang(hass) {
  const raw = hass?.locale?.language || hass?.language || navigator.language || "en";
  if (raw === "pt-BR" || LANGS.includes(raw)) return raw;
  const base = raw.split("-")[0];
  if (base === "zh") return "zh-Hans";
  return base === "fr" || LANGS.includes(base) ? base : "en";
}

// dict = { en: { "texte français": "english", … }, de: {…} } ; {nom} est remplacé par vars.nom
export function ttTranslate(dict, hass, fr, vars) {
  const lang = ttLang(hass);
  const s = lang === "fr" ? fr : dict[lang]?.[fr] ?? dict.en?.[fr] ?? fr;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : s;
}
