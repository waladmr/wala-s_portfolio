/* =========================================
   CHANGEMENT DE LANGUE — FR / EN / ES / AR
   Le HTML reste écrit en français ; ce script remplace
   les textes à la volée grâce à i18n-dict.js.
   ========================================= */
(function () {
  const LANGS = ['fr', 'en', 'es', 'ar'];
  const IDX   = { en: 0, es: 1, ar: 2 };
  let DICT    = window.I18N_DICT || {};
  // Dictionnaires chargés seulement si la page n'est pas affichée en français (data-dicts="…" sur la balise de ce script)
  const SOURCES = ((document.currentScript && document.currentScript.dataset.dicts) || '').split(/\s+/).filter(Boolean);
  const AVEC_SELECTEUR = !(document.currentScript && document.currentScript.dataset.selecteur === 'non');
  let dictPret = SOURCES.length ? null : Promise.resolve();
  function chargerDicts() {
    if (dictPret) return dictPret;
    dictPret = SOURCES.reduce((p, src) => p.then(() => new Promise(res => {
      const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s);
    })), Promise.resolve()).then(() => { DICT = window.I18N_DICT || {}; dictCharge = true; });
    return dictPret;
  }
  let dictCharge = !SOURCES.length;
  const ATTRS = ['alt', 'aria-label', 'placeholder', 'title', 'data-title'];

  // Motifs répétés (badges, certificats…) : [regex, en, es, ar]
  const PATTERNS = [
    [/^Agrandir le certificat (.+)$/, 'Enlarge the $1 certificate', 'Ampliar el certificado $1', 'تكبير شهادة $1'],
    [/^Certificat (.+)$/,             '$1 certificate',             'Certificado $1',           'شهادة $1'],
    [/^Badge (.+)$/,                  '$1 badge',                   'Insignia $1',              'شارة $1'],
    [/^Logo (.+)$/,                   '$1 logo',                    'Logotipo de $1',           'شعار $1'],
    [/^N° (.+)$/,                     'No. $1',                     'N.º $1',                   'رقم $1'],
    [/^AR \/ FR \/ EN$/,              'AR / FR / EN',               'AR / FR / EN',             'العربية / الفرنسية / الإنجليزية'],
  ];

  const norm = s => s.replace(/\s+/g, ' ').trim();

  function t(fr, lang) {
    lang = lang || current;
    if (lang === 'fr' || !fr) return fr;
    const key = norm(fr);
    const row = DICT[key];
    if (row && row[IDX[lang]]) return row[IDX[lang]];
    for (const p of PATTERNS) {
      if (p[0].test(key)) return key.replace(p[0], p[1 + IDX[lang]]);
    }
    return fr;
  }

  // --- Mémorise les textes français d'origine ---
  const textNodes = [];
  const attrNodes = [];
  function collect(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || p.closest('script, style, svg, [data-no-i18n]')) return NodeFilter.FILTER_REJECT;
        return /[A-Za-zÀ-ÿ]/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    let n;
    while ((n = walker.nextNode())) {
      const v = n.nodeValue;
      textNodes.push({ n, fr: norm(v), lead: v.match(/^\s*/)[0], trail: v.match(/\s*$/)[0] });
    }
    root.querySelectorAll('*').forEach(el => {
      if (el.closest('[data-no-i18n]')) return;
      ATTRS.forEach(a => {
        if (el.hasAttribute(a) && /[A-Za-zÀ-ÿ]/.test(el.getAttribute(a))) {
          attrNodes.push({ el, a, fr: el.getAttribute(a) });
        }
      });
    });
  }

  const frTitle = document.title;
  let current = 'fr';

  function apply(lang) {
    if (!LANGS.includes(lang)) lang = 'fr';
    if (lang !== 'fr' && !dictCharge) { chargerDicts().then(() => apply(lang)); return; }
    current = lang;
    const html = document.documentElement;
    html.lang = lang;
    html.dir  = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t(frTitle, lang);

    textNodes.forEach(o => {
      const tr = t(o.fr, lang);
      o.n.nodeValue = o.lead + tr + o.trail;
    });
    attrNodes.forEach(o => o.el.setAttribute(o.a, t(o.fr, lang)));

    // Texte « Bientôt disponible » (pseudo-élément CSS)
    html.style.setProperty('--soon-label', JSON.stringify(t('Bientôt disponible', lang)));

    // Sélecteur
    document.querySelectorAll('.lang-option').forEach(b => {
      const on = b.dataset.lang === lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const cur = document.querySelector('.lang-current');
    if (cur) cur.textContent = lang.toUpperCase();

    try { localStorage.setItem('portfolio-lang', lang); } catch (e) {}
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  // --- Sélecteur dans la barre de navigation ---
  function buildSwitcher() {
    const nav = document.querySelector('.nav-inner');
    if (!nav) return;
    const wrap = document.createElement('div');
    wrap.className = 'lang-switch';
    wrap.setAttribute('data-no-i18n', '');
    wrap.innerHTML =
      '<button type="button" class="lang-btn" aria-haspopup="true" aria-expanded="false" aria-label="Langue / Language">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>' +
        '<span class="lang-current">FR</span>' +
      '</button>' +
      '<div class="lang-menu" role="menu" hidden>' +
        '<button type="button" role="menuitemradio" class="lang-option" data-lang="fr"><b>FR</b> Français</button>' +
        '<button type="button" role="menuitemradio" class="lang-option" data-lang="en"><b>EN</b> English</button>' +
        '<button type="button" role="menuitemradio" class="lang-option" data-lang="es"><b>ES</b> Español</button>' +
        '<button type="button" role="menuitemradio" class="lang-option" data-lang="ar" lang="ar"><b>AR</b> العربية</button>' +
      '</div>';
    nav.insertBefore(wrap, document.getElementById('navToggle'));

    const btn = wrap.querySelector('.lang-btn');
    const menu = wrap.querySelector('.lang-menu');
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btn.setAttribute('aria-expanded', String(!menu.hidden));
    });
    menu.addEventListener('click', e => {
      const o = e.target.closest('.lang-option');
      if (!o) return;
      apply(o.dataset.lang);
      close();
      btn.focus();
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  // --- Démarrage ---
  collect(document.body);
  if (AVEC_SELECTEUR) buildSwitcher();

  let start = 'fr';
  const q = new URLSearchParams(location.search).get('lang');
  if (q && LANGS.includes(q)) start = q;
  else {
    try {
      const saved = localStorage.getItem('portfolio-lang');
      if (saved && LANGS.includes(saved)) start = saved;
    } catch (e) {}
  }
  if (start !== 'fr' && !dictCharge) {
    // première visite dans une autre langue : on masque la page le temps de charger les traductions (2 s au plus)
    const html = document.documentElement; html.style.visibility = 'hidden';
    html.lang = start; html.dir = start === 'ar' ? 'rtl' : 'ltr';
    const montrer = () => { html.style.visibility = ''; };
    setTimeout(montrer, 2000);
    chargerDicts().then(() => { apply(start); montrer(); });
  } else apply(start);

  window.i18n = { t: fr => t(fr), set: apply, get lang() { return current; } };
})();
