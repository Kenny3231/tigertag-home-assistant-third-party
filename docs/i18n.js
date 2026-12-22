// Traduction de la page : le français d'index.html est la source et sert de clé.
(() => {
  const LANGS = {
    en: "English", fr: "Français", de: "Deutsch", es: "Español", it: "Italiano", nl: "Nederlands",
    pl: "Polski", pt: "Português", "pt-BR": "Português (Brasil)", ru: "Русский", tr: "Türkçe", "zh-Hans": "简体中文",
  };
  const DICTS = (window.TT_I18N = window.TT_I18N || {});
  const INLINE = ["STRONG", "EM", "CODE", "SPAN"];
  const SKIP = ["SCRIPT", "STYLE", "SVG", "PRE", "CODE"];
  const norm = s => s.replace(/\s+/g, " ").trim();
  const items = []; // { fr, set(valeur) }, capturés une seule fois sur la page française

  const add = (raw, write) => {
    const fr = norm(raw);
    if (!/\p{L}/u.test(fr)) return;
    const [before, after] = [raw.match(/^\s*/)[0], raw.match(/\s*$/)[0]];
    items.push({ fr, set: v => write(v === undefined ? raw : before + v + after) });
  };

  const walk = el => {
    for (const a of ["alt", "title", "aria-label"])
      if (el.getAttribute(a)) add(el.getAttribute(a), v => el.setAttribute(a, v));
    if (SKIP.includes(el.tagName.toUpperCase())) return;
    const nodes = [...el.childNodes];
    const hasText = nodes.some(n => n.nodeType === 3 && n.nodeValue.trim());
    // phrase mêlée de balises : traduite en bloc, sinon l'ordre des mots serait figé
    if (hasText && el.children.length && [...el.children].every(c => INLINE.includes(c.tagName))) {
      add(el.innerHTML, v => { el.innerHTML = v; });
      return;
    }
    for (const n of nodes) {
      if (n.nodeType === 1) walk(n);
      else if (n.nodeType === 3) add(n.nodeValue, v => { n.nodeValue = v; });
    }
  };

  const title = document.querySelector("title");
  add(title.textContent, v => { title.textContent = v; });
  const meta = document.querySelector('meta[name="description"]');
  add(meta.content, v => { meta.content = v; });
  walk(document.body);

  let current = "fr";
  const t = fr => DICTS[current]?.[fr] ?? fr;

  const apply = lang => {
    current = lang;
    document.documentElement.lang = lang;
    for (const it of items) it.set(DICTS[lang]?.[it.fr]);
  };

  let wanted;
  const setLang = lang => {
    wanted = lang;
    if (lang === "fr" || DICTS[lang]) return apply(lang);
    const s = document.createElement("script");
    s.src = `./i18n/${lang}.js`;
    s.onload = () => { if (wanted === lang) apply(lang); };
    s.onerror = () => { select.value = current; };
    document.head.appendChild(s);
  };

  // même règle que les cartes (www/i18n/i18n.js) ; null si la langue n'est pas gérée
  const match = raw => {
    if (!raw) return null;
    const low = raw.toLowerCase();
    const exact = Object.keys(LANGS).find(l => l.toLowerCase() === low);
    if (exact) return exact;
    const base = low.split("-")[0];
    return base === "zh" ? "zh-Hans" : LANGS[base] ? base : null;
  };

  let saved = null;
  try { saved = localStorage.getItem("tt-lang"); } catch {}

  const select = document.getElementById("lang-select");
  for (const [code, name] of Object.entries(LANGS)) select.add(new Option(name, code));
  const initial = match(new URLSearchParams(location.search).get("lang"))
    || match(saved) || match(navigator.language) || "en";
  select.value = initial;
  select.addEventListener("change", () => {
    try { localStorage.setItem("tt-lang", select.value); } catch {}
    setLang(select.value);
  });
  setLang(initial);

  window.ttI18n = { t };
})();
