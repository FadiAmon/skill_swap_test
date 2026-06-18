// Lightweight i18n module.
//
// Usage in HTML:
//   <span data-i18n="nav.home"></span>
//   <input data-i18n-placeholder="auth.emailPlaceholder">
//
// Anything marked with class="welcome-en" / data-no-i18n is left alone -
// the "Welcome to SkillSwap" headline always stays in English.

const SkillSwapI18N = (() => {
  const RTL_LANGS = ['he', 'ar'];
  const SUPPORTED = ['en', 'he', 'ar'];

  let translations = {};
  let currentLang = localStorage.getItem('ss_lang') || 'en';
  if (!SUPPORTED.includes(currentLang)) currentLang = 'en';

  function get(obj, path) {
    return path.split('.').reduce((node, key) => (node && node[key] !== undefined) ? node[key] : undefined, obj);
  }

  function t(key, vars) {
    let value = get(translations, key);
    if (value === undefined) return key;
    if (vars) {
      Object.keys(vars).forEach(k => {
        value = value.replace(`{${k}}`, vars[k]);
      });
    }
    return value;
  }

  function applyDirection(lang) {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL_LANGS.includes(lang) ? 'rtl' : 'ltr';
  }

  function apply() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const value = get(translations, key);
      if (value !== undefined) el.textContent = value;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const value = get(translations, key);
      if (value !== undefined) el.placeholder = value;
    });

    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      const value = get(translations, key);
      if (value !== undefined) el.setAttribute('aria-label', value);
    });

    document.querySelectorAll('.lang-select').forEach(sel => {
      sel.value = currentLang;
    });

    document.dispatchEvent(new CustomEvent('i18n:applied', { detail: { lang: currentLang } }));
  }

  async function load(lang) {
    if (!SUPPORTED.includes(lang)) lang = 'en';

    try {
      const res = await fetch(`/${lang}.json`);
      translations = await res.json();
    } catch (err) {
      console.error('Failed to load translations for', lang, err);
      if (lang !== 'en') return load('en');
      translations = {};
    }

    currentLang = lang;
    localStorage.setItem('ss_lang', lang);
    applyDirection(lang);
    apply();
  }

  function init() {
    applyDirection(currentLang);

    document.querySelectorAll('.lang-select').forEach(sel => {
      sel.value = currentLang;
      sel.addEventListener('change', (e) => load(e.target.value));
    });

    return load(currentLang);
  }

  return {
    init,
    load,
    t,
    get currentLang() { return currentLang; }
  };
})();
