// ============================================================
// Langue (FR / EN) — bascule instantanée, sans rechargement
// L('texte fr', 'english text') : les deux versions restent côte à côte.
// T('fr', 'en') : texte bilingue dans les données, résolu par resolve().
// ============================================================

export const LANGS = ['fr', 'en'];

const KEY = 'health_os_lang';

function initialLang() {
  try {
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch (e) { /* ignore */ }
  const navigator = globalThis.navigator || {};
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'fr';
  return /^fr\b/i.test(nav) ? 'fr' : 'en';
}

let lang = initialLang();
const listeners = [];

export const getLang = () => lang;
export const locale = () => (lang === 'en' ? 'en-GB' : 'fr-FR');
/** Espaces insécables du français : jamais de « : » en début de ligne. */
const tidy = (s) => (typeof s === 'string' ? s.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : s);
export const L = (fr, en) => (lang === 'en' ? en : tidy(fr));

export function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ }
  if (globalThis.document) document.documentElement.lang = l;
  listeners.forEach((fn) => fn(l));
}
export const onLangChange = (fn) => { listeners.push(fn); };

// ---------- Données bilingues ----------
const BI = Symbol('bilingual');
export const T = (fr, en) => ({ [BI]: true, fr, en });

/** Copie profonde où chaque T(fr, en) est remplacé par le texte de la langue courante. */
export function resolve(v) {
  if (Array.isArray(v)) return v.map(resolve);
  if (v && typeof v === 'object') {
    if (v[BI]) return lang === 'en' ? v.en : tidy(v.fr);
    const out = {};
    for (const k of Object.keys(v)) out[k] = resolve(v[k]);
    return out;
  }
  return v;
}

if (globalThis.document) document.documentElement.lang = lang;
