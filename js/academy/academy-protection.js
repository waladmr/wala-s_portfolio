(function () {
  const VUES = ['video', 'note', 'notes', 'documents', 'playlist', 'reel', 'reels', 'examen'], ATTENTE = 2500, SANS_COMPTE = 8000, HOTES = '.ya-lecteur[open], .msg-visio--pdf[open]';
  const t = s => (API ? API.t(s) : s), compte = () => (API && API.compte) || null;
  const html = document.documentElement;
  let API = null, calque = null, signature = '', depuis = 0, connu = false, rideau = 0;

  const el = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const fondateur = () => { const c = compte(); return !!(c && c.estAdmin && c.estAdmin()); };
  const membre = () => { const c = compte(); return (c && c.utilisateur && c.utilisateur()) || null; };
  const reunion = () => !!document.querySelector('.msg-reu.msg-appel:not(.reduit)');
  const protegee = () => VUES.includes(document.body.dataset.view) || !!document.querySelector('.ya-lecteur[open]');

  function motif(texte) {
    const x = texte.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), l = Math.max(240, texte.length * 8 + 60), h = 150;
    const mot = (px, py) => `<text x="${px}" y="${py}" transform="rotate(-24 ${px} ${py})" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#808893" fill-opacity=".34">${x}</text>`;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h * 2}">${mot(16, h - 14)}${mot(16 - l / 2, h * 2 - 14)}${mot(16 + l / 2, h * 2 - 14)}</svg>`)}")`;
  }
  function texte() {
    const u = membre(), c = compte(), d = new Date().toLocaleDateString('fr-FR');
    return u ? `${String((c.nom && c.nom()) || 'Yousfi Academy').slice(0, 40)} · ${String(u.id).slice(0, 8)} · ${d}` : `Yousfi Academy · ${d}`;
  }
  function marquer(hote, s) { let c = hote.querySelector(':scope > .ya-filigrane'); if (!c) { c = el('div', 'ya-filigrane'); c.setAttribute('aria-hidden', 'true'); hote.appendChild(c); } if (c.dataset.s !== s) { c.dataset.s = s; c.style.backgroundImage = motif(s); } return c; }

  function actualiser() {
    const m = !!membre(); if (fondateur()) depuis = 0; else if (!depuis || m !== connu) depuis = Date.now(); connu = m;
    const actif = depuis && Date.now() - depuis >= (m ? ATTENTE : SANS_COMPTE), page = actif && protegee(), marque = page && !reunion();
    html.classList.toggle('ya-protege', !!page);
    if (!page) html.classList.remove('ya-masque');
    signature = actif ? texte() : '';
    if (marque) calque = marquer(document.body, signature); else if (calque) { calque.remove(); calque = null; }
    const plein = document.fullscreenElement, hotes = new Set(actif && !reunion() ? document.querySelectorAll(HOTES) : []);
    if (marque && plein && plein !== html && plein !== document.body && !/^(IFRAME|VIDEO)$/.test(plein.tagName)) hotes.add(plein);
    document.querySelectorAll('.ya-filigrane').forEach(f => { if (f !== calque && !hotes.has(f.parentElement)) f.remove(); });
    hotes.forEach(h => marquer(h, signature));
  }
  const masquer = oui => { if (!oui) { html.classList.remove('ya-masque'); return; } if (html.classList.contains('ya-protege')) html.classList.add('ya-masque'); };
  const verifier = () => setTimeout(() => masquer(!document.hasFocus()), 60);

  let pdfjs = null;
  const base = () => new URL('js/vendor/pdfjs/', document.baseURI).href;
  const chargerPdf = () => pdfjs || (pdfjs = import(base() + 'pdf.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = base() + 'pdf.worker.mjs'; return m; }).catch(e => { pdfjs = null; throw e; }));
  async function garder(url, reponse) {
    const u = new URL(url, location.href); if (/\.supabase\.co$/.test(u.hostname)) u.search = '';
    const c = await caches.open('ya-hors-ligne'); await c.put(u.href, reponse);
  }
  async function lire(doc, conserver) {
    const d = el('dialog', 'ya-lecteur'), titre = t(doc.titre); d.setAttribute('aria-label', titre);
    const tete = el('header', 'ya-lecteur-tete'), n = el('b', null, titre), pages = el('span'), x = el('button', null, '✕'); n.dir = 'auto'; x.type = 'button'; x.setAttribute('aria-label', t('Fermer'));
    const zone = el('div', 'ya-lecteur-pages'), info = el('p', null, t('Ouverture du PDF…')); zone.tabIndex = 0; zone.setAttribute('aria-label', titre); zone.appendChild(info);
    tete.append(n, pages, x); d.append(tete, zone); document.body.appendChild(d);
    let ouvert = null, obs = null; const fermer = () => { if (d.open) d.close(); };
    x.addEventListener('click', fermer); window.addEventListener('hashchange', fermer);
    d.addEventListener('close', () => { window.removeEventListener('hashchange', fermer); if (obs) obs.disconnect(); if (ouvert) ouvert.loadingTask.destroy().catch(() => {}); d.remove(); actualiser(); });
    d.showModal(); actualiser();
    try {
      const r = await fetch(doc.fichier); if (!r.ok) throw new Error('indisponible');
      if (conserver) garder(doc.fichier, r.clone()).then(() => { const avis = el('p', 'ya-lecteur-avis', t('Fiche gardée dans l’application, lisible hors ligne.')); avis.setAttribute('role', 'status'); tete.after(avis); setTimeout(() => avis.remove(), 5000); }).catch(() => {});
      const donnees = new Uint8Array(await r.arrayBuffer()), m = await chargerPdf(), b = base();
      const p = await m.getDocument({ data: donnees, cMapUrl: b + 'cmaps/', cMapPacked: true, standardFontDataUrl: b + 'standard_fonts/', wasmUrl: b + 'wasm/', iccUrl: b + 'iccs/', enableXfa: false, isEvalSupported: false }).promise;
      if (!d.open) { p.loadingTask.destroy().catch(() => {}); return; }
      ouvert = p; pages.textContent = p.numPages + ' ' + t(p.numPages > 1 ? 'pages' : 'page'); zone.textContent = '';
      const f = (await p.getPage(1)).getViewport({ scale: 1 });
      const rendre = async (cadre, visible) => {
        if (!visible) { cadre.textContent = ''; delete cadre.dataset.rendu; return; }
        if (cadre.dataset.rendu) return; cadre.dataset.rendu = '1';
        try {
          const pg = await p.getPage(Number(cadre.dataset.page)), v1 = pg.getViewport({ scale: 1 }); cadre.style.aspectRatio = v1.width + ' / ' + v1.height;
          const vp = pg.getViewport({ scale: Math.max(.5, Math.min(2.5, cadre.clientWidth * Math.min(2, window.devicePixelRatio || 1) / v1.width)) }), cv = el('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
          await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; if (cadre.dataset.rendu && cadre.isConnected && !cadre.firstChild) cadre.appendChild(cv);
        } catch (e) { delete cadre.dataset.rendu; }
      };
      obs = new IntersectionObserver(l => l.forEach(e => rendre(e.target, e.isIntersecting)), { root: zone, rootMargin: '600px 0px' });
      for (let i = 1; i <= p.numPages; i++) { const c = el('div', 'ya-lecteur-page'); c.dataset.page = i; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('Page') + ' ' + i); c.style.aspectRatio = f.width + ' / ' + f.height; zone.appendChild(c); obs.observe(c); }
    } catch (e) { if (d.open) { zone.textContent = ''; zone.appendChild(el('p', null, t('Impossible d’afficher ce PDF ici.'))); } }
  }

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); const copie = !!a && a.hasAttribute('download'); if (!a || (copie && !window.YAAndroid) || !API || fondateur() || e.ctrlKey || e.metaKey) return;
    const doc = API.A.documents.find(x => x.fichier && x.fichier === a.getAttribute('href')); if (!doc) return;
    e.preventDefault(); lire(doc, copie);
  });
  document.addEventListener('contextmenu', e => { if (html.classList.contains('ya-protege') && !e.target.closest('input, textarea, [contenteditable]')) e.preventDefault(); });
  document.addEventListener('keyup', e => {
    if (e.key !== 'PrintScreen' || !html.classList.contains('ya-protege')) return;
    masquer(true); clearTimeout(rideau); rideau = setTimeout(verifier, 1500);
    try { navigator.clipboard.writeText('').catch(() => {}); } catch (x) {}
  });
  window.addEventListener('blur', verifier); window.addEventListener('focus', () => masquer(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) masquer(true); else verifier(); });
  document.addEventListener('ya-rendu', actualiser); document.addEventListener('fullscreenchange', actualiser); setInterval(actualiser, 1000);
  (window.YA_PLUGINS = window.YA_PLUGINS || []).push(x => { API = x; });
  actualiser();
})();
