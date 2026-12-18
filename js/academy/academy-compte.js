/* =====================================================================
   Yousfi Academy — Compte étudiant (Supabase)
   - Inscription / connexion par e-mail et mot de passe, dans l'onglet Profil.
   - La progression reste enregistrée sur l'appareil (le site marche sans compte) ;
     une fois connecté, elle est copiée sur le compte et synchronisée en continu :
     vidéos terminées, meilleurs scores de quiz, exercices réussis, notes personnelles,
     reels aimés, prénom.
   - Seules l'adresse du projet et la clé PUBLIQUE sont ici : elles sont faites pour
     être publiques, la sécurité est assurée par les règles RLS de la base
     (voir supabase/01-schema.sql). Aucune clé secrète ne doit jamais apparaître ici.
   ===================================================================== */
window.YA_PLUGINS = window.YA_PLUGINS || [];
window.YA_PLUGINS.push(function (Y) {
  const CFG = {
    url: 'https://wqgnwbhwopzlwxnydgti.supabase.co',
    cle: 'sb_publishable_VaRKFcubLuArZeloJopz_g_WJdj8wLZ',
    // bibliothèque hébergée sur le site (js/vendor) ; copies externes seulement en secours
    libs: ['js/vendor/supabase-2.120.0.js', 'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js']
  };
  const { store, T, t, esc, ico } = Y;
  const CLE_SESSION = 'sb-wqgnwbhwopzlwxnydgti-auth-token';
  const PAGE = location.origin + location.pathname;     // …/academy.html (retour des e-mails)

  let nomCompte = '';     // prénom enregistré sur le compte (table profils), seule source pour l'affichage
  let photoCompte = '';   // chemin de la photo de profil dans le stockage « avatars » (vide = initiale)
  let sb = null, user = null, admin = false, etat = 'deconnecte', derniereSync = 0, recuperation = false, envoye = '';

  /* ---------- Liens reçus par e-mail (confirmation, mot de passe oublié) ----------
     Supabase revient sur le site avec les jetons dans l'adresse (#access_token=…).
     On les lit avant que le site ne s'affiche, puis on ouvre l'onglet Profil. */
  let jetons = null, lienOtp = null;
  {
    // Nouveau format des e-mails : academy.html?token_hash=…&type=recovery|email (vérifié par le site lui-même)
    const q = new URLSearchParams(location.search);
    if (q.get('token_hash') && q.get('type')) {
      lienOtp = { token_hash: q.get('token_hash'), type: q.get('type') };
      history.replaceState(null, '', location.pathname + '#tableau');
    }
    const h = location.hash.replace(/^#/, '');
    if (/(^|&)(access_token|error_description)=/.test(h)) {
      jetons = Object.fromEntries(new URLSearchParams(h));
      history.replaceState(null, '', location.pathname + location.search + '#tableau');
    }
  }

  /* ---------- Chargement de la bibliothèque Supabase (seulement si utile) ---------- */
  function charger() {
    if (sb) return Promise.resolve(sb);
    return window.YASupa.charger({ auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }).then(c => {
      if (sb) return sb;
      sb = c;
      sb.auth.onAuthStateChange((ev, session) => {
        if (ev === 'PASSWORD_RECOVERY') recuperation = true;
        const avant = user && user.id; user = session ? session.user : null;
        // (différé : on n'appelle pas Supabase depuis l'intérieur de ce rappel, cela peut bloquer la bibliothèque)
        if (user && user.id !== avant) setTimeout(() => { ouvrir(); connecte(); }, 0);
        else if (!user && ev === 'SIGNED_OUT') { admin = false; etat = 'deconnecte'; setTimeout(verrouiller, 0); }
      });
      return sb;
    });
  }

  async function demarrer() {
    try { await charger(); } catch (e) { etat = 'horsligne'; dessiner(); return; }   // hors ligne : une session déjà enregistrée garde l'accès
    if (lienOtp) {
      const o = lienOtp; lienOtp = null;
      if (o.type === 'recovery') recuperation = true;
      const { error } = await sb.auth.verifyOtp({ token_hash: o.token_hash, type: o.type === 'signup' ? 'email' : o.type });
      if (error) { recuperation = false; console.warn('Lien e-mail :', error.message); Y.toast(t('Ce lien n’est plus valable. Demandez-en un nouveau.'), 7000); }
      else if (o.type !== 'recovery') Y.toast(t('Adresse confirmée : votre compte est actif.'), 6000);
    }
    if (jetons) {
      const j = jetons; jetons = null;
      if (j.error_description) { Y.toast(t('Ce lien n’est plus valable. Demandez-en un nouveau.'), 7000); }
      else if (j.access_token && j.refresh_token) {
        if (j.type === 'recovery') recuperation = true;
        const { error } = await sb.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
        if (error) Y.toast(t('Ce lien n’est plus valable. Demandez-en un nouveau.'), 7000);
        else if (j.type === 'signup') Y.toast(t('Adresse confirmée : votre compte est actif.'), 6000);
      }
    }
    const { data } = await sb.auth.getSession();
    if (data.session && !user) { user = data.session.user; ouvrir(); connecte(); }
    else if (!data.session) { user = null; verrouiller(); }   // session absente ou expirée → page de connexion
    else dessiner();
  }

  /* Données d'étude enregistrées sur l'appareil : toutes les clés « ya-… » sauf les préférences d'affichage.
     Effacées à la déconnexion, et si un autre compte se connecte sur le même appareil (rien ne passe d'un compte à l'autre). */
  const GARDER = new Set(['ya-theme', 'ya-theme-sombre', 'ya-app', 'ya-texte', 'ya-rappels']);
  function viderLocal() {
    try { Object.keys(localStorage).filter(k => k.startsWith('ya-') && !GARDER.has(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  }

  /* ---------- Contenus de l'Academy : lus dans la base après la connexion ---------- */
  function appliquerContenu(d) {
    if (!d) return;
    const A = Y.A;
    ['categories', 'playlists', 'videos', 'documents', 'reels', 'notes'].forEach(k => { if (!Array.isArray(A[k])) A[k] = []; A[k].splice(0, A[k].length, ...(d[k] || [])); });
    A.config = Object.assign(A.config || {}, d.config || {});
  }
  let liensFiches = 0;
  async function chargerContenu() {
    const d = await window.YASupa.lire(sb);
    brut('ya-contenu', d);                  // copie sur l'appareil (effacée à la déconnexion)
    appliquerContenu(d);
    try { await window.YASupa.urlsFiches(sb, Y.A.documents); liensFiches = Date.now(); } catch (e) { console.warn('Fiches :', e.message); }
  }
  // liens des fiches privées : renouvelés avant expiration (6 h)
  setInterval(() => { if (user && sb && Date.now() - liensFiches > 5 * 3600e3) chargerContenu().then(() => Y.render(true)).catch(() => {}); }, 600e3);
  { const c = store.get('ya-contenu', null); if (c) appliquerContenu(c); }   // tout de suite, avant le premier affichage

  async function connecte() {
    etat = 'sync'; dessiner();
    const proprio = store.get('ya-proprio', null);
    if (proprio && proprio !== user.id) viderLocal();          // progression d'un autre compte : on ne la mélange pas
    // Une seule fois par appareil : l'ancienne synchronisation pouvait mélanger des données d'autres comptes (compte admin).
    // On repart de la copie du compte, qui fait foi.
    if (store.get('ya-sync-version', 0) < 2) viderLocal();
    brut('ya-sync-version', 2);
    brut('ya-proprio', user.id);
    try {
      const r = await sb.rpc('est_admin'); admin = !!r.data;
      codeAdmin = !admin && await verifierNiveau();
      await chargerContenu();
      await synchroniser();
      etat = 'ok'; derniereSync = Date.now();
      photoEnAttente();
      activerNotificationsTelephone();
    } catch (e) { console.error(e); etat = 'erreur'; }
    dessiner();
  }

  Y.compte = { client: () => charger(), utilisateur: () => user, estAdmin: () => admin, nom: () => nomCompte, photo: () => urlPhoto(photoCompte) };

  /* ---------- Photo de profil (stockage « avatars », dossier du compte) ---------- */
  const urlPhoto = chemin => (chemin ? window.YASupa.CFG.url + '/storage/v1/object/public/avatars/' + chemin.split('/').map(encodeURIComponent).join('/') : '');
  Y.urlPhoto = urlPhoto;
  const ATTENTE = 'yaPhotoAttente';          // photo choisie à l'inscription, envoyée à la première connexion
  /** Recadre au centre et réduit à 320 × 320 (WebP, sinon JPEG) : une photo légère, quel que soit le fichier choisi. */
  function reduirePhoto(fichier) {
    return new Promise((ok, ko) => {
      if (!fichier || !/^image\//.test(fichier.type)) return ko(new Error('format'));
      if (fichier.size > 15e6) return ko(new Error('taille'));
      const img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = () => {
        const c = Math.min(img.naturalWidth, img.naturalHeight), N = 320, cv = document.createElement('canvas');
        cv.width = cv.height = N;
        cv.getContext('2d').drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, N, N);
        URL.revokeObjectURL(url);
        cv.toBlob(b => (b && b.type === 'image/webp' ? ok(b) : cv.toBlob(j => (j ? ok(j) : ko(new Error('format'))), 'image/jpeg', 0.86)), 'image/webp', 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('format')); };
      img.src = url;
    });
  }
  const versDataUrl = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  async function envoyerPhoto(blob) {
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg', chemin = user.id + '/' + Date.now().toString(36) + '.' + ext, ancienne = photoCompte;
    const up = await sb.storage.from('avatars').upload(chemin, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
    if (up.error) throw up.error;
    const r = await sb.from('profils').update({ photo: chemin }).eq('id', user.id);
    if (r.error) { await sb.storage.from('avatars').remove([chemin]); throw r.error; }
    photoCompte = chemin;
    if (ancienne) sb.storage.from('avatars').remove([ancienne]).catch(() => {});
    dessiner(); Y.render(true);
  }
  async function retirerPhoto() {
    const ancienne = photoCompte;
    const r = await sb.from('profils').update({ photo: null }).eq('id', user.id);
    if (r.error) throw r.error;
    photoCompte = '';
    if (ancienne) sb.storage.from('avatars').remove([ancienne]).catch(() => {});
    dessiner(); Y.render(true);
  }
  /** Application Android : notifications même application fermée (annonces, vidéos, classement, série). */
  async function activerNotificationsTelephone() {
    if (!window.YAAndroid || !YAAndroid.activerNotifications || !user) return;
    try {
      const { data, error } = await sb.rpc('ma_cle_notifications');
      if (!error && data) YAAndroid.activerNotifications(String(data), window.YASupa.CFG.url, window.YASupa.CFG.cle);
    } catch (e) {}
  }
  async function photoEnAttente() {
    let a = null; try { a = JSON.parse(localStorage.getItem(ATTENTE) || 'null'); } catch (e) {}
    if (!a || !user) return;
    if (String(a.email || '').toLowerCase() !== String(user.email || '').toLowerCase()) return;
    try { localStorage.removeItem(ATTENTE); } catch (e) {}
    if (photoCompte) return;
    try { await envoyerPhoto(await (await fetch(a.data)).blob()); } catch (e) { console.warn('Photo de profil :', e.message); }
  }
  const avatar = (cls) => photoCompte
    ? `<img class="${cls} cpt-photo" src="${esc(urlPhoto(photoCompte))}" alt="" width="64" height="64" decoding="async">`
    : `<span class="${cls}">${esc((nomCompte || (user && user.email) || '?').trim().charAt(0).toUpperCase())}</span>`;

  /* ---------- Synchronisation complète : appareil ⇄ compte (on garde toujours le meilleur des deux) ---------- */
  // Toujours filtrer sur le compte connecté : un compte admin a le droit de lire les données de TOUS les étudiants,
  // sans ce filtre il recevrait leur progression et leur nom comme si c'étaient les siens.
  const lire = async (table, cols, colonneCompte) => {
    const { data, error } = await sb.from(table).select(cols).eq(colonneCompte || 'user_id', user.id);
    if (error) throw error; return data || [];
  };
  /* Suivi personnel (table etat_etudiant, une ligne JSON par compte) : part regardée de chaque vidéo,
     reels regardés jusqu'au bout, scores des quiz des vidéos. Fusion : on garde toujours le meilleur des deux. */
  const CLES_SUIVI = ['ya-visionnage', 'ya-reels-vus', 'ya-quiz-videos'];
  const vu = b => (b ? (String(b).match(/1/g) || []).length / b.length : 0);
  const FUSION = {
    'ya-visionnage': (a, b) => { const o = { ...(a || {}) }; Object.entries(b || {}).forEach(([id, x]) => {
      const y = o[id]; if (typeof x !== 'string') return;
      o[id] = typeof y !== 'string' ? x : y.length === x.length ? Array.from(y, (c, i) => (c === '1' || x[i] === '1' ? '1' : '0')).join('') : (vu(x) > vu(y) ? x : y);
    }); return o; },
    'ya-reels-vus': (a, b) => [...new Set([...(a || []), ...(b || [])])],
    'ya-quiz-videos': (a, b) => { const o = { ...(a || {}) }; Object.entries(b || {}).forEach(([id, x]) => { if (typeof x === 'number') o[id] = Math.max(o[id] ?? 0, x); }); return o; }
  };
  const suiviLocal = () => { const d = {}; CLES_SUIVI.forEach(k => { const v = store.get(k, null); if (v != null) d[k] = v; }); return d; };
  const envoyerSuivi = () => sb.from('etat_etudiant').upsert({ user_id: user.id, donnees: suiviLocal(), modifie_le: new Date().toISOString() });

  /* Toutes les autres données d'étude (XP, badges, série, défis, certificats, mode examen, révision, cartes mémoire,
     tâches, calendrier, examens, alarmes, Pomodoro…) : table donnees_etudiant, une ligne par clé « ya-… ».
     L'appareil compare régulièrement ce qu'il a avec ce qui a déjà été envoyé ; pour chaque clé, la plus récente gagne. */
  const HORS_COMPTE = new Set([...GARDER, ...CLES_SUIVI, 'ya-contenu', 'ya-proprio', 'ya-sync-version', 'ya-sync-t', 'ya-vues', 'ya-exos-type',
    'ya-exos-ok', 'ya-reels-aime', 'ya-nom', 'ya-bubble-pos', 'ya-hors-ligne', 'ya-apk']);
  const auCompte = k => /^ya-[a-zA-Z0-9_.:-]{1,80}$/.test(k) && !HORS_COMPTE.has(k) && !/^ya-(quiz-|mynote-|board|tableau|com-)/.test(k);
  const MAX_VALEUR = 1500000;
  let connu = null;                      // dernière version connue du compte, clé → texte (null tant que la synchro n'a pas eu lieu)
  let envoiEnCours = null, tableDonnees = true;
  const instantane = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (auCompte(k)) o[k] = localStorage.getItem(k); } } catch (e) {} return o; };
  async function synchroniserDonnees(lignes) {
    const dates = store.get('ya-sync-t', {}), local = instantane(), serveur = {}, envoi = [];
    lignes.forEach(l => { serveur[l.cle] = l; });
    Object.values(serveur).forEach(l => {
      if (l.modifie_le > (dates[l.cle] || 0) && local[l.cle] !== (l.valeur == null ? undefined : l.valeur)) {
        try { if (l.valeur == null) localStorage.removeItem(l.cle); else localStorage.setItem(l.cle, l.valeur); } catch (e) {}
        dates[l.cle] = l.modifie_le;
      }
    });
    const apres = instantane();
    Object.entries(apres).forEach(([k, v]) => {
      const l = serveur[k];
      if ((!l || l.valeur !== v) && v.length <= MAX_VALEUR) { dates[k] = dates[k] || Date.now(); envoi.push({ user_id: user.id, cle: k, valeur: v, modifie_le: dates[k] }); }
    });
    brut('ya-sync-t', dates);
    connu = {}; Object.values(serveur).forEach(l => { if (l.valeur != null) connu[l.cle] = l.valeur; });
    if (envoi.length) await envoyerLignes(envoi);
  }
  async function envoyerLignes(envoi) {
    for (let i = 0; i < envoi.length; i += 40) {
      const part = envoi.slice(i, i + 40);
      const { error } = await sb.from('donnees_etudiant').upsert(part, { onConflict: 'user_id,cle' });
      if (error) throw error;
      part.forEach(l => { if (l.valeur == null) delete connu[l.cle]; else connu[l.cle] = l.valeur; });
    }
  }
  /** Envoie ce qui a changé sur l'appareil depuis le dernier envoi (appelé régulièrement, et avant la déconnexion). */
  function pousserDonnees() {
    if (!user || !sb || !connu || !tableDonnees || etat === 'sync') return Promise.resolve();
    if (envoiEnCours) return envoiEnCours;
    const local = instantane(), dates = store.get('ya-sync-t', {}), envoi = [], now = Date.now();
    Object.entries(local).forEach(([k, v]) => { if (connu[k] !== v && v.length <= MAX_VALEUR) { dates[k] = now; envoi.push({ user_id: user.id, cle: k, valeur: v, modifie_le: now }); } });
    Object.keys(connu).forEach(k => { if (!(k in local)) { dates[k] = now; envoi.push({ user_id: user.id, cle: k, valeur: null, modifie_le: now }); } });
    if (!envoi.length) return Promise.resolve();
    brut('ya-sync-t', dates);
    envoiEnCours = envoyerLignes(envoi).then(() => { etat = 'ok'; derniereSync = Date.now(); },
      e => { console.warn('Synchronisation :', e.message); etat = 'erreur'; if (/quota|54000/.test(e.message + e.code)) Y.toast(t('Espace du compte plein : certaines données restent seulement sur cet appareil.'), 7000); })
      .then(() => { envoiEnCours = null; dessiner(); });
    return envoiEnCours;
  }
  setInterval(pousserDonnees, 20000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pousserDonnees(); });
  window.addEventListener('pagehide', () => { pousserDonnees(); });

  async function synchroniser() {
    const uid = user.id;
    const [vues, quiz, exos, notes, reels, profil, suivi] = await Promise.all([
      lire('progression_videos', 'video_id'), lire('tentatives_quiz', 'note_id,score'), lire('exercices_reussis', 'generateur'),
      lire('notes_personnelles', 'video_id,texte,modifie_le'), lire('reels_aimes', 'reel_id'), lire('profils', '*', 'id'),
      lire('etat_etudiant', 'donnees').catch(() => null)          // table absente (avant 04-…sql) : on ignore
    ]);
    // données d'étude (table ajoutée par 07-…sql ; absente : tout reste sur l'appareil, comme avant)
    let donnees = null;
    try { donnees = await lire('donnees_etudiant', 'cle,valeur,modifie_le'); } catch (e) { tableDonnees = false; console.warn('Données d’étude :', e.message); }
    if (donnees) await synchroniserDonnees(donnees);
    const ecrire = [];
    const existe = id => Y.vid(id);

    // vidéos terminées : union
    const vS = new Set(vues.map(x => x.video_id)), vL = store.get('ya-vues', []);
    const aEnvoyer = vL.filter(id => !vS.has(id) && existe(id));
    if (aEnvoyer.length) ecrire.push(sb.from('progression_videos').upsert(aEnvoyer.map(video_id => ({ user_id: uid, video_id })), { onConflict: 'user_id,video_id', ignoreDuplicates: true }));
    brut('ya-vues', [...new Set([...vL, ...vS])]);

    // quiz : meilleur score
    const best = {}; quiz.forEach(q => { best[q.note_id] = Math.max(best[q.note_id] || 0, q.score); });
    Y.A.notes.filter(n => n.quiz && n.quiz.length).forEach(n => {
      const l = store.get('ya-quiz-' + n.id, null), s = best[n.id];
      if (l != null && (s == null || l > s)) ecrire.push(sb.from('tentatives_quiz').insert({ user_id: uid, note_id: n.id, score: Math.min(l, n.quiz.length), total: n.quiz.length }));
      if (s != null && (l == null || s > l)) brut('ya-quiz-' + n.id, s);
    });

    // exercices réussis : nombre par type d'exercice
    const cS = {}; exos.forEach(x => { cS[x.generateur] = (cS[x.generateur] || 0) + 1; });
    const cL = store.get('ya-exos-type', {}), lignes = [];
    Object.keys(cL).forEach(g => { for (let i = cS[g] || 0; i < Math.min(cL[g], 500); i++) lignes.push({ user_id: uid, generateur: g }); });
    if (lignes.length) ecrire.push(sb.from('exercices_reussis').insert(lignes));
    const fus = { ...cS }; Object.keys(cL).forEach(g => { fus[g] = Math.max(cL[g], cS[g] || 0); });
    brut('ya-exos-type', fus);
    brut('ya-exos-ok', Math.max(store.get('ya-exos-ok', 0), Object.values(fus).reduce((a, b) => a + b, 0)));

    // notes personnelles : la plus récente gagne
    const nS = {}; notes.forEach(x => { nS[x.video_id] = x; });
    Y.A.videos.forEach(v => {
      const l = store.get('ya-mynote-' + v.id, null), s = nS[v.id], ts = s ? Date.parse(s.modifie_le) : 0;
      if (l && l.txt && (!s || (l.ts || 0) > ts)) ecrire.push(sb.from('notes_personnelles').upsert({ user_id: uid, video_id: v.id, texte: String(l.txt).slice(0, 5000), modifie_le: new Date(l.ts || Date.now()).toISOString() }));
      else if (s && (!l || ts > (l.ts || 0))) brut('ya-mynote-' + v.id, { txt: s.texte, ts });
    });

    // reels aimés : union
    const rS = new Set(reels.map(x => x.reel_id)), rL = store.get('ya-reels-aime', []);
    const rEnv = rL.filter(id => !rS.has(id) && (Y.A.reels || []).some(r => r.id === id));
    if (rEnv.length) ecrire.push(sb.from('reels_aimes').upsert(rEnv.map(reel_id => ({ user_id: uid, reel_id })), { onConflict: 'user_id,reel_id', ignoreDuplicates: true }));
    brut('ya-reels-aime', [...new Set([...rL, ...rS])]);

    // suivi personnel : fusion appareil ⇄ compte
    if (suivi) {
      const serveur = (suivi[0] && suivi[0].donnees) || {};
      CLES_SUIVI.forEach(k => { const f = FUSION[k](store.get(k, null), serveur[k]); if (JSON.stringify(f) !== JSON.stringify(store.get(k, null))) brut(k, f); });
      if (JSON.stringify(suiviLocal()) !== JSON.stringify(serveur)) ecrire.push(envoyerSuivi());
    }

    // prénom : celui du compte fait foi ; « ya-nom » sur l'appareil n'en est qu'une copie (salutation du tableau de bord)
    photoCompte = (profil[0] && profil[0].photo) || '';
    const nomS = profil[0] && profil[0].nom;
    if (nomS) { nomCompte = nomS; brut('ya-nom', nomS); }
    else { nomCompte = (user.user_metadata && user.user_metadata.nom) || ''; if (nomCompte) { brut('ya-nom', nomCompte); ecrire.push(sb.from('profils').update({ nom: nomCompte.slice(0, 80) }).eq('id', uid)); } }

    const res = await Promise.all(ecrire);
    const err = res.find(r => r && r.error); if (err) throw err.error;
    Y.checkBadges(true); Y.render(true);
  }

  /* ---------- Synchronisation en continu : chaque enregistrement local part aussi vers le compte ---------- */
  const setLocal = store.set.bind(store);
  const brut = (k, v) => setLocal(k, v);           // écriture locale sans renvoi vers le serveur
  const minuteurs = {};
  store.set = (k, v) => {
    const avant = store.get(k, null);
    setLocal(k, v);
    if (user && sb && etat !== 'sync') try { envoyer(k, avant, v); } catch (e) { console.error(e); }
    if (auCompte(k)) { clearTimeout(minuteurs.donnees); minuteurs.donnees = setTimeout(pousserDonnees, 3000); }
  };
  const signaler = p => p.then(r => { if (r && r.error) { console.warn('Synchronisation :', r.error.message); etat = 'erreur'; } else { etat = 'ok'; derniereSync = Date.now(); } dessiner(); });
  function envoyer(k, avant, v) {
    const uid = user.id;
    if (k === 'ya-vues') {
      const a = new Set(avant || []), b = new Set(v || []);
      const plus = [...b].filter(x => !a.has(x) && Y.vid(x)), moins = [...a].filter(x => !b.has(x));
      if (plus.length) signaler(sb.from('progression_videos').upsert(plus.map(video_id => ({ user_id: uid, video_id })), { onConflict: 'user_id,video_id', ignoreDuplicates: true }));
      if (moins.length) signaler(sb.from('progression_videos').delete().eq('user_id', uid).in('video_id', moins));
    } else if (k.startsWith('ya-quiz-')) {
      const n = Y.note(k.slice(8));
      if (n && n.quiz && n.quiz.length && typeof v === 'number' && v > (avant || -1)) signaler(sb.from('tentatives_quiz').insert({ user_id: uid, note_id: n.id, score: Math.min(v, n.quiz.length), total: n.quiz.length }));
    } else if (k === 'ya-exos-type') {
      const lignes = []; Object.keys(v || {}).forEach(g => { for (let i = (avant || {})[g] || 0; i < v[g]; i++) lignes.push({ user_id: uid, generateur: g }); });
      if (lignes.length && lignes.length < 50) signaler(sb.from('exercices_reussis').insert(lignes));
    } else if (k.startsWith('ya-mynote-')) {
      const id = k.slice(10); clearTimeout(minuteurs[k]);
      minuteurs[k] = setTimeout(() => { if (v && v.txt && Y.vid(id)) signaler(sb.from('notes_personnelles').upsert({ user_id: uid, video_id: id, texte: String(v.txt).slice(0, 5000), modifie_le: new Date(v.ts || Date.now()).toISOString() })); }, 1500);
    } else if (CLES_SUIVI.includes(k)) {
      clearTimeout(minuteurs.suivi);
      minuteurs.suivi = setTimeout(() => { if (user && sb && user.id === uid) signaler(envoyerSuivi()); }, k === 'ya-visionnage' ? 8000 : 1000);
    } else if (k === 'ya-reels-aime') {
      const a = new Set(avant || []), b = new Set(v || []);
      const plus = [...b].filter(x => !a.has(x)), moins = [...a].filter(x => !b.has(x));
      if (plus.length) signaler(sb.from('reels_aimes').upsert(plus.map(reel_id => ({ user_id: uid, reel_id })), { onConflict: 'user_id,reel_id', ignoreDuplicates: true }));
      if (moins.length) signaler(sb.from('reels_aimes').delete().eq('user_id', uid).in('reel_id', moins));
    }
  }

  /* =====================================================================
     Interface
     - Page de connexion obligatoire (#porte) : personne n'entre dans la plateforme sans compte.
     - Carte « Mon compte » en haut de l'onglet Profil, une fois connecté.
     ===================================================================== */
  let mode = 'connexion';
  const LOGO = `<img class="logo-h logo-clair porte-logo" src="assets/branding/logo-horizontal-fond-clair.svg" alt="Yousfi Academy" width="188" height="64">
    <img class="logo-h logo-sombre porte-logo" src="assets/branding/logo-horizontal-fond-sombre.svg" alt="Yousfi Academy" width="188" height="64">`;

  const champ = (nom, label, type, ac, extra) => `<label class="porte-champ"><span>${T(label)}</span><input name="${nom}" type="${type}" autocomplete="${ac}" required ${extra || ''}></label>`;
  function formulaire(m) {
    if (m === 'nouveau') return `<form class="cpt-form" data-f="nouveau" novalidate>
        <p class="porte-info">${T('Choisissez un nouveau mot de passe pour votre compte.')}</p>
        ${champ('mdp', 'Nouveau mot de passe', 'password', 'new-password', 'minlength="8"')}
        <button class="btn btn--primary porte-btn" type="submit">${T('Enregistrer et entrer')}</button><p class="cpt-msg" role="status" aria-live="polite"></p></form>`;
    if (envoye) return `<div class="porte-envoye">${ico('mail')}<b>${T('Vérifiez votre boîte mail')}</b><p>${esc(envoye)}</p>
        <p class="vmeta">${T('Pensez à regarder dans les courriers indésirables.')}</p>
        <button type="button" class="btn btn--primary porte-btn" data-mode="connexion">${T('Retour à la connexion')}</button></div>`;
    const insc = m === 'inscription', oubli = m === 'oubli';
    return `<form class="cpt-form" data-f="${m}" novalidate>
        ${insc ? `<p class="porte-info">${T('Inscrivez-vous pour accéder aux cours, aux exercices et au Mechanical Hub.')}</p>` : ''}
        ${oubli ? `<p class="porte-info">${T('Entrez votre adresse e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.')}</p>` : ''}
        ${insc ? `<label class="porte-photo"><span class="porte-photo-ap">${ico('user')}</span><span><b>${T('Photo de profil')}</b> <em>(${T('facultatif')})</em><br><small>${T('Touchez pour choisir une photo')}</small></span>
          <input type="file" accept="image/*" data-photo-inscription hidden></label>` : ''}
        ${insc ? `<label class="porte-champ"><span>${T('Nom et prénom')} <em>(${T('tels qu’ils apparaîtront sur vos certificats')})</em></span><input name="nom" maxlength="80" autocomplete="name" required value="${esc(store.get('ya-nom', ''))}"></label>` : ''}
        ${champ('email', 'Adresse e-mail', 'email', 'email')}
        ${oubli ? '' : champ('mdp', insc ? 'Mot de passe (8 caractères minimum)' : 'Mot de passe', 'password', insc ? 'new-password' : 'current-password', 'minlength="8"')}
        <div class="porte-captcha"></div>
        <button class="btn btn--primary porte-btn" type="submit">${T(insc ? 'S’inscrire' : oubli ? 'Envoyer le lien' : 'Se connecter')}</button>
        <p class="cpt-msg" role="status" aria-live="polite"></p>
        ${m === 'connexion' ? `<button type="button" class="linkbtn porte-oubli" data-mode="oubli">${T('Mot de passe oublié ?')}</button>` : ''}
      </form>`;
  }
  const LANGUES = [['fr', 'Français'], ['ar', 'العربية'], ['en', 'English'], ['es', 'Español']];
  function porteHTML() {
    const m = recuperation && user ? 'nouveau' : mode;
    const bas = m === 'connexion' ? `${T('Vous n’avez pas de compte ?')} <button type="button" class="linkbtn" data-mode="inscription">${T('Inscrivez-vous')}</button>`
      : m === 'nouveau' ? '' : `${T('Vous avez déjà un compte ?')} <button type="button" class="linkbtn" data-mode="connexion">${T('Connectez-vous')}</button>`;
    return `<div class="porte-in">
      <div class="porte-carte">${LOGO}
        <p class="porte-slogan">${T('Le génie mécanique, expliqué simplement.')}</p>
        ${formulaire(m)}
      </div>
      ${bas ? `<div class="porte-carte porte-bas">${bas}</div>` : ''}
      <p class="porte-legal"><a href="confidentialite.html">${T('Confidentialité et données personnelles')}</a></p>
      <nav class="porte-langues" aria-label="${T('Langue')}">${LANGUES.map(([c, l]) => `<button type="button" data-langue="${c}" ${Y.lang() === c ? 'aria-current="true"' : ''}>${l}</button>`).join('')}</nav>
    </div>`;
  }
  function carteCompte() {
    if (!user) return '';
    const quand = derniereSync ? new Date(derniereSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const st = { sync: ['…', 'Synchronisation en cours…'], ok: ['✓', 'Progression enregistrée sur votre compte' + (quand ? ' · ' + quand : '')], erreur: ['!', 'Synchronisation impossible pour le moment : votre progression reste sur cet appareil et sera envoyée plus tard.'], horsligne: ['!', 'Hors ligne : votre progression sera envoyée au retour de la connexion.'] }[etat] || ['', ''];
    return `<div class="cpt-ok"><label class="cpt-av-btn" title="${T('Changer la photo de profil')}">${avatar('cpt-av')}<span class="cpt-av-edit" aria-hidden="true">${ico('edit')}</span>
          <input type="file" accept="image/*" data-photo hidden aria-label="${T('Changer la photo de profil')}"></label>
        <div><b>${esc(nomCompte || t('Mon compte'))}</b>${admin ? ' <span class="cpt-admin">Admin</span>' : ''}<br><span class="vmeta">${esc(user.email || '')}</span></div>
        <button type="button" class="btn btn--ghost" data-deco>${T('Se déconnecter')}</button></div>
        ${photoCompte ? `<p class="cpt-photo-act"><button type="button" class="linkbtn" data-photo-retirer>${T('Retirer la photo de profil')}</button></p>` : ''}
        <p class="cpt-etat cpt-etat--${etat}"><b>${st[0]}</b> ${T(st[1])}</p>
        ${admin ? `<p><a class="btn btn--primary" href="admin.html">${ico('gear')}${T('Ouvrir Yousfi Admin')}</a></p>` : ''}
        ${codeAdmin ? `<form class="cpt-code" data-code><p class="vmeta">${T('Compte administrateur : entrez le code à 6 chiffres de votre application d’authentification pour retrouver vos droits.')}</p>
          <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required aria-label="${T('Code de vérification')}">
          <button class="btn btn--primary" type="submit">${T('Valider')}</button><p class="cpt-msg" role="status"></p></form>` : ''}
        ${!admin && !codeAdmin && etat !== 'sync' ? `<details class="cpt-suppr"><summary>${T('Supprimer mon compte')}</summary>
          <p>${T('Votre compte et toutes vos données (progression, XP, badges, certificats, notes, questions, tâches…) seront définitivement effacés. Cette action est irréversible.')}</p>
          <label class="porte-champ"><span>${T('Pour confirmer, tapez votre adresse e-mail')}</span><input data-suppr-mail type="email" autocomplete="off"></label>
          <button type="button" class="btn btn--danger" data-suppr-compte>${T('Supprimer définitivement mon compte')}</button><p class="cpt-msg" role="status"></p></details>` : ''}`;
  }
  function lier(box) {
    box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; envoye = ''; dessiner(); const i = document.querySelector('#porte input'); if (i) i.focus(); }));
    box.querySelectorAll('[data-langue]').forEach(b => b.addEventListener('click', () => { if (window.i18n) i18n.set(b.dataset.langue); }));
    const re = box.querySelector('[data-reessayer]'); if (re) re.addEventListener('click', () => { etat = 'deconnecte'; dessiner(); demarrer(); });
    const deco = box.querySelector('[data-deco]');
    if (deco) deco.addEventListener('click', async () => {
      deco.disabled = true;
      try { await pousserDonnees(); } catch (e) {}   // rien n'est perdu : tout part sur le compte avant d'effacer l'appareil
      try { if (window.YAAndroid && YAAndroid.desactiverNotifications) { YAAndroid.desactiverNotifications(); await sb.rpc('ma_cle_notifications', { nouvelle: true }); } } catch (e) {}
      if (etat === 'erreur' && !confirm(t('Une partie de vos données n’a pas pu être envoyée sur votre compte (connexion ?). Elles seront perdues sur cet appareil si vous vous déconnectez maintenant. Se déconnecter quand même ?'))) { deco.disabled = false; return; }
      try { await sb.auth.signOut(); } catch (e) {}
      viderLocal();                                  // la progression reste sur le compte, plus sur l'appareil
      try { if (window.caches) await caches.delete('ya-hors-ligne'); } catch (e) {}   // fiches privées copiées pour le hors ligne
      location.replace(location.pathname);           // page de connexion propre, sans données en mémoire
    });
    const ph = box.querySelector('[data-photo]');
    if (ph) ph.addEventListener('change', async () => {
      const f = ph.files && ph.files[0]; if (!f) return;
      Y.toast(t('Envoi de la photo…'));
      try { await envoyerPhoto(await reduirePhoto(f)); Y.toast(t('Photo de profil enregistrée.')); }
      catch (e) { Y.toast(t(e.message === 'format' ? 'Choisissez une image (JPEG, PNG, WebP…).' : e.message === 'taille' ? 'Image trop lourde (15 Mo au plus).' : 'Envoi de la photo impossible. Réessayez.'), 6000); }
    });
    const phr = box.querySelector('[data-photo-retirer]');
    if (phr) phr.addEventListener('click', async () => { try { await retirerPhoto(); } catch (e) { Y.toast(t('Impossible pour le moment. Réessayez.')); } });
    // inscription : aperçu de la photo choisie
    const choix = box.querySelector('[data-photo-inscription]');
    if (choix) choix.addEventListener('change', async () => {
      const f = choix.files && choix.files[0], ap = box.querySelector('.porte-photo-ap');
      if (!f) return;
      try { const b = await reduirePhoto(f); choix._photo = await versDataUrl(b); ap.innerHTML = `<img src="${choix._photo}" alt="">`; ap.classList.add('on'); }
      catch (e) { choix.value = ''; choix._photo = null; Y.toast(t('Choisissez une image (JPEG, PNG, WebP…).')); }
    });
    const fc = box.querySelector('[data-code]');
    if (fc) fc.addEventListener('submit', async e => {
      e.preventDefault(); const msg = fc.querySelector('.cpt-msg');
      msg.textContent = t('Un instant…');
      const ok = await validerCode(fc.elements.code.value.trim());
      if (!ok) { msg.className = 'cpt-msg ko'; msg.textContent = t('Code incorrect ou expiré.'); return; }
      codeAdmin = false; await connecte();
    });
    const sup = box.querySelector('[data-suppr-compte]');
    if (sup) sup.addEventListener('click', async () => {
      const msg = sup.nextElementSibling, mail = box.querySelector('[data-suppr-mail]').value.trim().toLowerCase();
      if (!user || mail !== String(user.email || '').toLowerCase()) { msg.className = 'cpt-msg ko'; msg.textContent = t('L’adresse ne correspond pas à votre compte.'); return; }
      if (!confirm(t('Dernière confirmation : supprimer définitivement votre compte ?'))) return;
      sup.disabled = true; msg.className = 'cpt-msg'; msg.textContent = t('Suppression…');
      const { error } = await sb.rpc('supprimer_mon_compte');
      if (error) { sup.disabled = false; msg.className = 'cpt-msg ko'; msg.textContent = t('Suppression impossible pour le moment. Réessayez ou écrivez au fondateur.'); return; }
      try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
      viderLocal();
      try { indexedDB.deleteDatabase('ya-tableau'); if (window.caches) await caches.delete('ya-hors-ligne'); } catch (e) {}
      alert(t('Votre compte a été supprimé. Merci d’avoir utilisé Yousfi Academy.'));
      location.replace(location.pathname);
    });
    const f = box.querySelector('form:not([data-code])');
    if (f) { f._captcha = window.YASupa.captcha(f.querySelector('.porte-captcha')); f.addEventListener('submit', e => { e.preventDefault(); soumettre(f); }); }
  }

  /* ---------- Compte admin protégé par la vérification en deux étapes ----------
     Mot de passe seul → session de niveau 1 : la base refuse les droits d'admin tant que le code n'est pas donné. */
  let codeAdmin = false;
  async function verifierNiveau() {
    try {
      const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      return !!(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2');
    } catch (e) { return false; }
  }
  async function validerCode(code) {
    try {
      const { data } = await sb.auth.mfa.listFactors();
      const f = data && data.totp && data.totp.find(x => x.status === 'verified'); if (!f) return false;
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code });
      return !error;
    } catch (e) { return false; }
  }
  function dessiner() {
    const c = document.getElementById('compte'); if (c) { c.innerHTML = carteCompte(); c.hidden = !user; lier(c); }
    const p = document.getElementById('porte');
    if (p) {
      const actif = p.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
      const saisie = actif ? [...p.querySelectorAll('input')].map(i => [i.name, i.value]) : null;
      const m2 = p.querySelector('form') && p.querySelector('form').dataset.f;
      p.innerHTML = porteHTML(); lier(p);
      // si le formulaire est le même, on remet ce qui était tapé (rien n'est perdu)
      if (saisie && p.querySelector('form') && p.querySelector('form').dataset.f === m2) saisie.forEach(([n, v]) => { const i = p.querySelector(`input[name="${n}"]`); if (i) i.value = v; });
    }
  }

  /* ---------- Verrou : sans session, seule la page de connexion est visible ---------- */
  function verrouiller() {
    document.documentElement.classList.add('verrou');
    let p = document.getElementById('porte');
    if (!p) { p = document.createElement('div'); p.id = 'porte'; p.className = 'porte'; document.body.appendChild(p); }
    dessiner();
  }
  function ouvrir() {
    if (recuperation) return verrouiller();          // lien « mot de passe oublié » : d'abord le nouveau mot de passe
    document.documentElement.classList.remove('verrou');
    const p = document.getElementById('porte'); if (p) p.remove();
  }
  document.addEventListener('langchange', () => dessiner());

  const MSG = {
    'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
    'Email not confirmed': 'Confirmez d’abord votre adresse : cliquez sur le lien reçu par e-mail.',
    'User already registered': 'Un compte existe déjà avec cette adresse. Connectez-vous.'
  };
  async function soumettre(f) {
    const msg = f.querySelector('.cpt-msg'), btn = f.querySelector('button[type=submit]');
    const v = k => (f.elements[k] ? f.elements[k].value.trim() : '');
    const dire = (cl, m) => { msg.className = 'cpt-msg ' + cl; msg.textContent = m; };
    const m = f.dataset.f;
    if (m !== 'nouveau' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return dire('ko', t('Adresse e-mail invalide.'));
    if (m === 'inscription' && v('nom').split(/\s+/).length < 2) return dire('ko', t('Indiquez votre nom et votre prénom.'));
    if ((m === 'inscription' || m === 'nouveau') && f.elements.mdp.value.length < 8) return dire('ko', t('Le mot de passe doit contenir au moins 8 caractères.'));
    if (m === 'connexion' && !f.elements.mdp.value) return dire('ko', t('Entrez votre mot de passe.'));
    btn.disabled = true; dire('', t('Un instant…'));
    try {
      await charger();
      const captchaToken = m === 'nouveau' || !f._captcha ? undefined : await f._captcha.jeton();
      if (window.YASupa.CFG.turnstile && m !== 'nouveau' && !captchaToken) { btn.disabled = false; return dire('ko', t('Cochez la vérification « Je ne suis pas un robot ».')); }
      let r;
      if (m === 'connexion') r = await sb.auth.signInWithPassword({ email: v('email'), password: f.elements.mdp.value, options: { captchaToken } });
      else if (m === 'inscription') {
        store.set('ya-nom', v('nom'));
        r = await sb.auth.signUp({ email: v('email'), password: f.elements.mdp.value, options: { data: { nom: v('nom') }, emailRedirectTo: PAGE, captchaToken } });
        if (!r.error) {
          const ph = f.querySelector('[data-photo-inscription]');
          if (ph && ph._photo) try { localStorage.setItem(ATTENTE, JSON.stringify({ email: v('email'), data: ph._photo })); } catch (e) {}
          if (r.data && r.data.session) return;   // (si la confirmation par e-mail était désactivée : entrée directe)
          envoye = t('Un lien de confirmation a été envoyé à') + ' ' + v('email') + '. ' + t('Cliquez dessus pour activer votre compte, puis connectez-vous.'); dessiner(); return;
        }
      } else if (m === 'oubli') {
        r = await sb.auth.resetPasswordForEmail(v('email'), { redirectTo: PAGE, captchaToken });
        if (!r.error) { envoye = t('Si un compte existe avec cette adresse, un lien pour choisir un nouveau mot de passe vient d’être envoyé à') + ' ' + v('email') + '.'; dessiner(); return; }
      } else if (m === 'nouveau') {
        r = await sb.auth.updateUser({ password: f.elements.mdp.value });
        if (!r.error) { recuperation = false; Y.toast(t('Mot de passe modifié.')); ouvrir(); dessiner(); return; }
      }
      if (r.error) throw r.error;
    } catch (err) {
      if (f._captcha) f._captcha.reinit();          // un jeton anti-robots ne sert qu'une fois
      dire('ko', t(MSG[err.message] || (err.status === 429 ? 'Trop de tentatives : réessayez dans quelques minutes.' : err.message === 'hors ligne' ? 'Connexion impossible : vérifiez votre accès à Internet, puis réessayez.' : 'Une erreur est survenue. Vérifiez votre connexion et réessayez.')));
      btn.disabled = false;
    }
  }

  Y.onMount('tableau', root => {
    const page = root.querySelector('.dash'); if (!page) return;
    const box = document.createElement('section'); box.id = 'compte'; box.className = 'compte';
    page.insertBefore(box, page.firstChild);
    dessiner();
  });

  /* ---------- Démarrage ----------
     Pas de session enregistrée sur l'appareil → page de connexion immédiatement (rien d'autre n'est visible).
     Session enregistrée → on entre tout de suite (même hors ligne) et on la vérifie en arrière-plan. */
  let deja = false; try { deja = !!localStorage.getItem(CLE_SESSION); } catch (e) {}
  if (!deja || (jetons && jetons.type === 'recovery') || (lienOtp && lienOtp.type === 'recovery')) verrouiller();
  demarrer();
});
