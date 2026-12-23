// Traduction : la clé est le texte français. tl('Fermer') ou tl`${nom} est bloqué` (variables : {0}, {1}…). Clé absente : le français d'origine.
// Le dictionnaire de la langue (i18n/xx.js) est chargé à l'import ; rien pour le français. Les modules qui importent ce fichier attendent donc le dictionnaire.
const LANGS = ['fr', 'en', 'de', 'es', 'it', 'nl', 'pl', 'pt-BR', 'pt', 'ru', 'tr', 'zh-Hans'];
const pick = raw => { const s = String(raw || '').replace('_', '-'), l = s.toLowerCase(); return l.startsWith('zh') ? 'zh-Hans' : l === 'pt-br' ? 'pt-BR' : LANGS.find(k => k !== 'pt-BR' && k !== 'zh-Hans' && k.toLowerCase() === l.split('-')[0]) || 'en'; };
const home = () => { try { return window.parent !== window ? window.parent.document.querySelector('home-assistant')?.hass || null : null; } catch { return null; } }; // même accès que hass() de ha.js, sans l'importer (import circulaire)
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang'), h = home();
export const lang = pick(asked || h?.locale?.language || h?.language || (typeof navigator === 'undefined' ? '' : navigator.language));
export const locale = lang === 'fr' ? 'fr-FR' : lang;
let dict = {};
if (lang !== 'fr') try { dict = (await import(new URL(`./i18n/${lang}.js`, import.meta.url))).default; } catch { /* dictionnaire introuvable : français */ }

export function t(s, ...v) {
  const key = Array.isArray(s) ? s.reduce((a, p, i) => a + (i ? `{${i - 1}}` : '') + p, '') : s;
  return (dict[key] ?? key).replace(/\{(\d+)\}/g, (m, i) => v[i] ?? m);
}
export { t as tl };
export const num = (n, d) => n.toLocaleString(locale, d === undefined ? {} : { minimumFractionDigits: d, maximumFractionDigits: d }); // 13,8 en français, 13.8 en anglais
export const hm = d => lang === 'fr' ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });

// Textes fixes de la page : nœuds texte, title, aria-label et placeholder dont le contenu est une clé ; data-t : tout le contenu HTML de l'élément est la clé
if (typeof document !== 'undefined') {
  document.documentElement.lang = lang;
  if (lang !== 'fr') {
    const fix = (s, set) => { const k = s.trim(), v = dict[k]; if (v !== undefined) set(s.replace(k, () => v)); };
    for (const e of document.querySelectorAll('[data-t]')) fix(e.innerHTML, v => { e.innerHTML = v; });
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('script, style, [data-t]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    for (const n of nodes) fix(n.data, v => { n.data = v; });
    for (const a of ['title', 'aria-label', 'placeholder']) for (const e of document.querySelectorAll(`[${a}]`)) fix(e.getAttribute(a), v => e.setAttribute(a, v));
    fix(document.title, v => { document.title = v; });
  }
}
