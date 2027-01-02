(function () {
  const CFG = {
    url: 'https://wqgnwbhwopzlwxnydgti.supabase.co',
    cle: 'sb_publishable_VaRKFcubLuArZeloJopz_g_WJdj8wLZ',
    libs: ['js/vendor/supabase-2.120.0-leger.js', 'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'],
    turnstile: '0x4AAAAAAG3l3xPldcSRC0oY'
  };
  const PREFIXE_PRIVE = 'supabase://';

  let client = null, chargement = null;
  function charger(options) {
    if (client) return Promise.resolve(client);
    if (!chargement) chargement = new Promise((ok, ko) => {
      const pret = () => { client = window.supabase.createClient(CFG.url, CFG.cle, options || {}); ok(client); };
      const essayer = n => {
        if (window.supabase && window.supabase.createClient) return pret();
        if (n >= CFG.libs.length) { chargement = null; return ko(new Error('hors ligne')); }
        const s = document.createElement('script');
        s.src = CFG.libs[n]; s.async = true;
        s.onload = () => (window.supabase && window.supabase.createClient ? pret() : essayer(n + 1));
        s.onerror = () => { s.remove(); essayer(n + 1); };
        document.head.appendChild(s);
      };
      essayer(0);
    });
    return chargement;
  }

  const vide = v => (v == null ? '' : v);
  async function tout(sb, table, cols, ordre) {
    let q = sb.from(table).select(cols);
    (ordre || []).forEach(o => { q = q.order(o, { ascending: true }); });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  }

  async function lire(sb, complet) {
    const visible = x => complet || x.publie, etiquette = (x, o) => { if (!x.publie) { o.publie = false; if (x.publier_le) o.publier_le = new Date(x.publier_le).toISOString(); } return o; };
    const [conf, cats, pls, docs, notes, qs, vids, vers, reels, vqs] = await Promise.all([
      tout(sb, 'config_site', 'cle,valeur'),
      tout(sb, 'categories', '*', ['ordre']),
      tout(sb, 'playlists', '*', ['ordre']),
      tout(sb, 'documents', '*', ['ordre']),
      tout(sb, 'notes', '*', ['ordre']),
      tout(sb, 'quiz_questions', 'note_id,ordre,question,choix,bonne,explication', ['note_id', 'ordre']),
      tout(sb, 'videos', '*', ['ordre']),
      tout(sb, 'videos_versions', '*'),
      tout(sb, 'reels', '*', ['ordre']),
      tout(sb, 'video_questions', 'video_id,ordre,question,choix,bonne,explication', ['video_id', 'ordre']).catch(() => [])
    ]);
    const config = {}; conf.forEach(c => { config[c.cle] = c.valeur; });
    const fr = {}; vers.forEach(v => { if (v.langue === 'fr') fr[v.video_id] = v; });
    const rangPl = {}; pls.forEach((p, i) => { rangPl[p.id] = i; });
    const videosTriees = vids.slice().sort((a, b) =>
      (a.playlist_id == null ? 1e6 : rangPl[a.playlist_id] ?? 1e5) - (b.playlist_id == null ? 1e6 : rangPl[b.playlist_id] ?? 1e5) || a.ordre - b.ordre);
    return {
      config,
      categories: cats.map(c => ({ id: c.id, titre: c.titre, icone: vide(c.icone), couleur: vide(c.couleur) })),
      playlists: pls.filter(visible).map(p => etiquette(p, { id: p.id, titre: p.titre, categorie: p.categorie_id, annee: p.annee, module: vide(p.module), description: vide(p.description), objectifs: p.objectifs || [], youtube_liste: vide(p.youtube_liste), miniature: vide(p.miniature), acces_libre: !!p.acces_libre, langue: p.langue || 'fr', version_de: vide(p.version_de) })),
      videos: videosTriees.filter(visible).map(v => {
        const x = fr[v.id] || {};
        const o = { id: v.id, titre: vide(x.titre), categorie: v.categorie_id, playlist: vide(v.playlist_id), niveau: vide(v.niveau), duree: vide(v.duree),
          youtube: vide(x.youtube), video: vide(x.fichier), miniature: vide(x.miniature), description: vide(x.description) };
        if (v.note_id) o.note = v.note_id;
        if (v.document_id) o.document = v.document_id;
        if (v.enseignant_id) o.enseignant = v.enseignant_id;
        o.quiz = vqs.filter(q => q.video_id === v.id).map(q => ({ q: q.question, choix: q.choix, bonne: q.bonne, explication: vide(q.explication) }));
        return etiquette(v, o);
      }),
      documents: docs.filter(visible).map(d => etiquette(d, { id: d.id, titre: d.titre, categorie: vide(d.categorie_id), fichier: vide(d.fichier), pages: d.pages || 1, description: vide(d.description), playlist: vide(d.playlist_id) })),
      reels: reels.filter(visible).map(r => etiquette(r, { id: r.id, titre: r.titre, categorie: vide(r.categorie_id), date: vide(r.date_publication), duree: vide(r.duree),
        video: vide(r.fichier), miniature: vide(r.miniature), youtube: vide(r.youtube), description: vide(r.description) })),
      notes: notes.filter(visible).map(n => etiquette(n, { id: n.id, titre: n.titre, categorie: vide(n.categorie_id), lecture: n.lecture, resume: vide(n.resume),
        quiz: qs.filter(q => q.note_id === n.id).map(q => ({ q: q.question, choix: q.choix, bonne: q.bonne, explication: vide(q.explication) })), html: vide(n.html) }))
    };
  }

  async function urlsFiches(sb, docs, duree) {
    const priv = docs.filter(d => String(d.fichier || '').startsWith(PREFIXE_PRIVE + 'fiches/'));
    if (!priv.length) return;
    const chemins = priv.map(d => d.fichier.slice((PREFIXE_PRIVE + 'fiches/').length));
    const { data, error } = await sb.storage.from('fiches').createSignedUrls(chemins, duree || 6 * 3600);
    if (error) throw error;
    (data || []).forEach((r, i) => { if (r.signedUrl) priv[i].fichier = r.signedUrl; });
  }

  const nul = v => (v === '' || v == null ? null : v);
  const sortie = x => ({ publie: x.publie !== false, publier_le: x.publie === false && x.publier_le ? x.publier_le : null });
  const LIGNES = {
    categories: (c, i) => ({ id: c.id, titre: c.titre, icone: nul(c.icone), couleur: nul(c.couleur), ordre: i }),
    playlists: (p, i) => ({ id: p.id, titre: p.titre, categorie_id: p.categorie, annee: p.annee || null, module: nul(p.module), description: nul(p.description), objectifs: p.objectifs || [], youtube_liste: nul(p.youtube_liste), miniature: nul(p.miniature), acces_libre: p.acces_libre === true || p.acces_libre === 'true', langue: p.langue || 'fr', version_de: nul(p.version_de), ordre: i, ...sortie(p) }),
    documents: (d, i) => ({ id: d.id, titre: d.titre, categorie_id: nul(d.categorie), fichier: nul(d.fichier), pages: d.pages || null, description: nul(d.description), playlist_id: nul(d.playlist), ordre: i, ...sortie(d) }),
    notes: (n, i) => ({ id: n.id, titre: n.titre, categorie_id: nul(n.categorie), lecture: n.lecture || null, resume: nul(n.resume), html: nul(n.html), ordre: i, ...sortie(n) }),
    reels: (r, i) => ({ id: r.id, titre: r.titre, categorie_id: nul(r.categorie), date_publication: nul(r.date), duree: nul(r.duree), fichier: nul(r.video), youtube: nul(r.youtube), miniature: nul(r.miniature), description: nul(r.description), ordre: i, ...sortie(r) })
  };
  const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  async function ecrire(sb, avant, apres, journal) {
    const j = journal || (() => {});
    const ok = r => { if (r.error) throw r.error; return r; };
    const idx = (l) => new Map((l || []).map((x, i) => [x.id, [x, i]]));
    const rangVideo = new Map(); const compte = {};
    (apres.videos || []).forEach(v => { const k = v.playlist || ''; compte[k] = (compte[k] || 0) + 1; rangVideo.set(v.id, compte[k]); });
    const rangAvant = new Map(); const c2 = {};
    (avant.videos || []).forEach(v => { const k = v.playlist || ''; c2[k] = (c2[k] || 0) + 1; rangAvant.set(v.id, c2[k]); });

    const changes = (cle, ligne) => {
      const a = idx(avant[cle]), b = idx(apres[cle]);
      const maj = [], sup = [];
      b.forEach(([x, i], id) => { const y = a.get(id); if (!y || !egal(ligne(y[0], y[1]), ligne(x, i))) maj.push(ligne(x, i)); });
      a.forEach((_, id) => { if (!b.has(id)) sup.push(id); });
      return { maj, sup };
    };
    const ligneVideo = (v) => ({ id: v.id, playlist_id: nul(v.playlist), categorie_id: v.categorie, niveau: nul(v.niveau), duree: nul(v.duree),
      note_id: nul(v.note), document_id: nul(v.document), ...sortie(v) });
    const ligneVersion = v => ({ video_id: v.id, langue: 'fr', titre: v.titre, description: nul(v.description), fichier: nul(v.video), youtube: nul(v.youtube), miniature: nul(v.miniature) });

    for (const cle of ['categories', 'playlists', 'notes', 'documents']) {
      const { maj } = changes(cle, LIGNES[cle]);
      if (maj.length) { j('Enregistrement : ' + cle + ' (' + maj.length + ')'); ok(await sb.from(cle).upsert(maj)); }
    }
    const nA = idx(avant.notes), nB = idx(apres.notes);
    for (const [id, [n]] of nB) {
      const v = nA.get(id);
      if (!v || !egal(v[0].quiz || [], n.quiz || [])) {
        ok(await sb.from('quiz_questions').delete().eq('note_id', id));
        const qs = (n.quiz || []).map((q, i) => ({ note_id: id, ordre: i, question: q.q, choix: q.choix, bonne: q.bonne, explication: nul(q.explication) }));
        if (qs.length) ok(await sb.from('quiz_questions').insert(qs));
      }
    }
    const vA = idx(avant.videos), vB = idx(apres.videos), vMaj = [], verMaj = [];
    vB.forEach(([v], id) => {
      const x = vA.get(id);
      const l = { ...ligneVideo(v), ordre: rangVideo.get(id) };
      if (!x || !egal({ ...ligneVideo(x[0]), ordre: rangAvant.get(id) }, l)) vMaj.push(l);
      if (!x || !egal(ligneVersion(x[0]), ligneVersion(v))) verMaj.push(ligneVersion(v));
    });
    if (vMaj.length) { j('Enregistrement : vidéos (' + vMaj.length + ')'); ok(await sb.from('videos').upsert(vMaj)); }
    if (verMaj.length) ok(await sb.from('videos_versions').upsert(verMaj, { onConflict: 'video_id,langue' }));
    for (const [id, [v]] of vB) {
      const x = vA.get(id);
      if (x ? !egal(x[0].quiz || [], v.quiz || []) : (v.quiz || []).length) {
        j('Enregistrement : quiz de la vidéo « ' + (v.titre || id) + ' »');
        ok(await sb.from('video_questions').delete().eq('video_id', id));
        const qs = (v.quiz || []).map((q, i) => ({ video_id: id, ordre: i, question: q.q, choix: q.choix, bonne: q.bonne, explication: nul(q.explication) }));
        if (qs.length) ok(await sb.from('video_questions').insert(qs));
      }
    }
    { const { maj } = changes('reels', LIGNES.reels); if (maj.length) { j('Enregistrement : reels (' + maj.length + ')'); ok(await sb.from('reels').upsert(maj)); } }

    const supprimer = async (cle, table) => { const { sup } = changes(cle, LIGNES[cle] || ligneVideo); if (sup.length) { j('Suppression : ' + cle + ' (' + sup.length + ')'); ok(await sb.from(table).delete().in('id', sup)); } };
    await supprimer('reels', 'reels');
    { const sup = [...vA.keys()].filter(id => !vB.has(id)); if (sup.length) { j('Suppression : vidéos (' + sup.length + ')'); ok(await sb.from('videos').delete().in('id', sup)); } }
    await supprimer('documents', 'documents');
    await supprimer('notes', 'notes');
    await supprimer('playlists', 'playlists');
    await supprimer('categories', 'categories');

    const ca = avant.config || {}, cb = apres.config || {};
    const cles = Object.keys(cb).filter(k => !egal(ca[k], cb[k]));
    if (cles.length) { j('Enregistrement : réglages'); ok(await sb.from('config_site').upsert(cles.map(k => ({ cle: k, valeur: cb[k] })))); }
  }

  let scriptTurnstile = null;
  function captcha(conteneur) {
    if (!CFG.turnstile || !conteneur) return { jeton: () => Promise.resolve(undefined), reinit() {} };
    if (!scriptTurnstile) scriptTurnstile = new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
      s.onload = ok; s.onerror = () => { scriptTurnstile = null; ko(new Error('captcha')); };
      document.head.appendChild(s);
    });
    let id = null, valeur = null, attente = [];
    const fini = v => { valeur = v; attente.splice(0).forEach(f => f(v)); };
    scriptTurnstile.then(() => {
      id = window.turnstile.render(conteneur, {
        sitekey: CFG.turnstile, theme: 'auto', language: document.documentElement.lang || 'fr',
        callback: fini, 'expired-callback': () => { valeur = null; }, 'error-callback': () => { valeur = null; }
      });
    }).catch(() => { conteneur.textContent = 'Vérification anti-robots indisponible : vérifiez votre connexion.'; });
    return {
      jeton: () => (valeur ? Promise.resolve(valeur) : new Promise(r => { attente.push(r); setTimeout(() => r(undefined), 20000); })),
      reinit() { valeur = null; if (id != null && window.turnstile) window.turnstile.reset(id); }
    };
  }

  let decodeurHeic = null;
  async function estHeic(b) {
    try {
      const o = new Uint8Array(await b.slice(0, 32).arrayBuffer()), s = String.fromCharCode(...o);
      return s.slice(4, 8) === 'ftyp' && /hei[cxms]|hev[cxms]|mif1|msf1/.test(s.slice(8));
    } catch (e) { return false; }
  }
  async function decoderHeic(b) {
    if (!decodeurHeic) decodeurHeic = import(new URL('js/vendor/heic/heic-to-1.6.7.min.js', document.baseURI).href).catch(e => { decodeurHeic = null; throw e; });
    const m = await decodeurHeic;
    return new Promise((ok, ko) => {
      const g = setTimeout(() => ko(new Error('délai HEIC')), 60000);
      m.heicTo({ blob: b, type: 'bitmap' }).then(x => { clearTimeout(g); ok(x); }, e => { clearTimeout(g); ko(e instanceof Error ? e : new Error(String(e || 'HEIC'))); });
    });
  }

  const deja = new Set(); let envoyees = 0;
  function signalerErreur(message, source) {
    message = String(message || '').slice(0, 500);
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    if (!message || /^Script error\.?$|ResizeObserver loop|Non-Error promise rejection|AbortError|NetworkError|Failed to fetch|Load failed/i.test(message)) return;
    if (deja.has(message) || envoyees >= 5) return;
    deja.add(message); envoyees++;
    const v = (document.querySelector('script[src*="academy.js?v="], script[src*="admin.js?v="]') || { src: '' }).src.split('v=')[1] || '';
    setTimeout(() => {
      (client ? Promise.resolve(client) : charger()).then(sb => sb.rpc('signaler_erreur', {
        message, source: String(source || '').slice(0, 300), page: (location.pathname.split('/').pop() + location.hash).slice(0, 200),
        appareil: navigator.userAgent.slice(0, 300), version: v.slice(0, 40)
      })).catch(() => {});
    }, 1500);
  }
  window.addEventListener('error', e => { if (e.message) signalerErreur(e.message, (e.filename || '').split('/').pop() + ':' + (e.lineno || '') + ':' + (e.colno || '')); });
  window.addEventListener('unhandledrejection', e => { const r = e.reason; signalerErreur(r && (r.message || String(r)), r && r.stack ? String(r.stack).split('\n')[1] : 'promesse'); });
  document.addEventListener('securitypolicyviolation', e => { if (e.disposition === 'enforce' && !(e.blockedURI === 'eval' && !e.sourceFile) && !(/^blob/.test(e.blockedURI || '') && !e.sourceFile) && !/^https:\/\/connect\.facebook\.net\/|^(chrome|moz|safari-web)-extension/.test(e.blockedURI || '')) signalerErreur('Bloqué par la règle de sécurité : ' + e.effectiveDirective + ' ' + (e.blockedURI || ''), e.sourceFile || 'csp'); });

  window.YASupa = { CFG, charger, lire, ecrire, urlsFiches, captcha, signalerErreur, estHeic, decoderHeic, PREFIXE_PRIVE };
})();
