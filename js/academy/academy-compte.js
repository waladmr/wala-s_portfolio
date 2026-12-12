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
    lib: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'
  };
  const { store, T, t, esc, ico } = Y;
  const CLE_SESSION = 'sb-wqgnwbhwopzlwxnydgti-auth-token';
  const PAGE = location.origin + location.pathname;     // …/academy.html (retour des e-mails)

  let sb = null, user = null, admin = false, etat = 'deconnecte', derniereSync = 0, recuperation = false, envoye = '';

  /* ---------- Liens reçus par e-mail (confirmation, mot de passe oublié) ----------
     Supabase revient sur le site avec les jetons dans l'adresse (#access_token=…).
     On les lit avant que le site ne s'affiche, puis on ouvre l'onglet Profil. */
  let jetons = null;
  {
    const h = location.hash.replace(/^#/, '');
    if (/(^|&)(access_token|error_description)=/.test(h)) {
      jetons = Object.fromEntries(new URLSearchParams(h));
      history.replaceState(null, '', location.pathname + location.search + '#tableau');
    }
  }

  /* ---------- Chargement de la bibliothèque Supabase (seulement si utile) ---------- */
  let chargement = null;
  function charger() {
    if (sb) return Promise.resolve(sb);
    if (!chargement) chargement = new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = CFG.lib; s.async = true;
      s.onload = () => {
        sb = window.supabase.createClient(CFG.url, CFG.cle, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
        sb.auth.onAuthStateChange((ev, session) => {
          if (ev === 'PASSWORD_RECOVERY') recuperation = true;
          const avant = user && user.id; user = session ? session.user : null;
          // (différé : on n'appelle pas Supabase depuis l'intérieur de ce rappel, cela peut bloquer la bibliothèque)
          if (user && user.id !== avant) setTimeout(connecte, 0); else if (!user) { admin = false; etat = 'deconnecte'; setTimeout(dessiner, 0); }
        });
        ok(sb);
      };
      s.onerror = () => { chargement = null; ko(new Error('hors ligne')); };
      document.head.appendChild(s);
    });
    return chargement;
  }

  async function demarrer() {
    try { await charger(); } catch (e) { etat = 'horsligne'; dessiner(); return; }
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
    if (data.session && !user) { user = data.session.user; connecte(); } else dessiner();
  }

  async function connecte() {
    etat = 'sync'; dessiner();
    try {
      const r = await sb.rpc('est_admin'); admin = !!r.data;
      await synchroniser();
      etat = 'ok'; derniereSync = Date.now();
    } catch (e) { console.error(e); etat = 'erreur'; }
    dessiner();
  }

  /* ---------- Synchronisation complète : appareil ⇄ compte (on garde toujours le meilleur des deux) ---------- */
  const lire = async (table, cols) => { const { data, error } = await sb.from(table).select(cols); if (error) throw error; return data || []; };
  async function synchroniser() {
    const uid = user.id;
    const [vues, quiz, exos, notes, reels, profil] = await Promise.all([
      lire('progression_videos', 'video_id'), lire('tentatives_quiz', 'note_id,score'), lire('exercices_reussis', 'generateur'),
      lire('notes_personnelles', 'video_id,texte,modifie_le'), lire('reels_aimes', 'reel_id'), lire('profils', 'nom')
    ]);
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

    // prénom
    const nomS = profil[0] && profil[0].nom, nomL = store.get('ya-nom', '');
    if (nomS) brut('ya-nom', nomS); else if (nomL) ecrire.push(sb.from('profils').update({ nom: nomL.slice(0, 80) }).eq('id', uid));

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
    } else if (k === 'ya-reels-aime') {
      const a = new Set(avant || []), b = new Set(v || []);
      const plus = [...b].filter(x => !a.has(x)), moins = [...a].filter(x => !b.has(x));
      if (plus.length) signaler(sb.from('reels_aimes').upsert(plus.map(reel_id => ({ user_id: uid, reel_id })), { onConflict: 'user_id,reel_id', ignoreDuplicates: true }));
      if (moins.length) signaler(sb.from('reels_aimes').delete().eq('user_id', uid).in('reel_id', moins));
    } else if (k === 'ya-nom' && v) {
      signaler(sb.from('profils').update({ nom: String(v).slice(0, 80) }).eq('id', uid));
    }
  }

  /* ---------- Carte « Mon compte » en haut de l'onglet Profil ---------- */
  let mode = 'connexion';
  function carte() {
    if (recuperation && user) return `<h2>${ico('lock')}${T('Choisir un nouveau mot de passe')}</h2>
      <form class="cpt-form" data-f="nouveau" novalidate>
        <label><span>${T('Nouveau mot de passe')}</span><input name="mdp" type="password" minlength="8" autocomplete="new-password" required></label>
        <div class="cpt-act"><button class="btn btn--primary" type="submit">${T('Enregistrer')}</button></div><p class="cpt-msg" role="status"></p></form>`;
    if (user) {
      const quand = derniereSync ? new Date(derniereSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const st = { sync: ['…', 'Synchronisation en cours…'], ok: ['✓', 'Progression enregistrée sur votre compte' + (quand ? ' · ' + quand : '')], erreur: ['!', 'Synchronisation impossible pour le moment : votre progression reste sur cet appareil et sera envoyée plus tard.'] }[etat] || ['', ''];
      return `<div class="cpt-ok"><span class="cpt-av">${esc((store.get('ya-nom', '') || user.email || '?').trim().charAt(0).toUpperCase())}</span>
        <div><b>${esc(store.get('ya-nom', '') || t('Mon compte'))}</b>${admin ? ' <span class="cpt-admin">Admin</span>' : ''}<br><span class="vmeta">${esc(user.email || '')}</span></div>
        <button type="button" class="btn btn--ghost" data-deco>${T('Se déconnecter')}</button></div>
        <p class="cpt-etat cpt-etat--${etat}"><b>${st[0]}</b> ${T(st[1])}</p>
        ${admin ? `<p><a class="btn btn--primary" href="admin.html">${ico('gear')}${T('Ouvrir Yousfi Admin')}</a></p>` : ''}`;
    }
    if (etat === 'horsligne') return `<h2>${ico('user')}${T('Mon compte')}</h2><p class="vmeta">${T('Connexion au compte indisponible (hors ligne). Votre progression reste enregistrée sur cet appareil.')}</p>`;
    if (envoye) return `<h2>${ico('mail')}${T('Vérifiez votre boîte mail')}</h2><p>${T(envoye)}</p><p class="vmeta">${T('Pensez à regarder dans les courriers indésirables.')}</p><button type="button" class="linkbtn" data-mode="connexion">${T('Retour à la connexion')}</button>`;
    const insc = mode === 'inscription', oubli = mode === 'oubli';
    return `<h2>${ico('user')}${T(insc ? 'Créer un compte' : oubli ? 'Mot de passe oublié' : 'Se connecter')}</h2>
      <p class="vmeta">${T('Gratuit. Votre progression (vidéos, quiz, exercices, notes) est sauvegardée et retrouvée sur tous vos appareils.')}</p>
      <form class="cpt-form" data-f="${mode}" novalidate>
        ${insc ? `<label><span>${T('Prénom')}</span><input name="nom" maxlength="80" autocomplete="given-name" required value="${esc(store.get('ya-nom', ''))}"></label>` : ''}
        <label><span>${T('Adresse e-mail')}</span><input name="email" type="email" autocomplete="email" required></label>
        ${oubli ? '' : `<label><span>${T('Mot de passe')}${insc ? ' <em>(' + T('8 caractères minimum') + ')</em>' : ''}</span><input name="mdp" type="password" minlength="8" autocomplete="${insc ? 'new-password' : 'current-password'}" required></label>`}
        <div class="cpt-act"><button class="btn btn--primary" type="submit">${T(insc ? 'Créer mon compte' : oubli ? 'Recevoir un lien' : 'Se connecter')}</button>
          ${insc || oubli ? `<button type="button" class="linkbtn" data-mode="connexion">${T('J’ai déjà un compte')}</button>`
            : `<button type="button" class="linkbtn" data-mode="inscription">${T('Créer un compte')}</button><button type="button" class="linkbtn" data-mode="oubli">${T('Mot de passe oublié ?')}</button>`}</div>
        <p class="cpt-msg" role="status" aria-live="polite"></p>
      </form>`;
  }
  function dessiner() {
    const box = document.getElementById('compte'); if (!box) return;
    box.innerHTML = carte();
    box.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.mode; envoye = ''; dessiner(); }));
    const deco = box.querySelector('[data-deco]');
    if (deco) deco.addEventListener('click', async () => { await sb.auth.signOut(); user = null; admin = false; etat = 'deconnecte'; mode = 'connexion'; dessiner(); Y.toast(t('Vous êtes déconnecté. Votre progression reste sur cet appareil.')); });
    const f = box.querySelector('form'); if (f) f.addEventListener('submit', e => { e.preventDefault(); soumettre(f); });
  }
  const MSG = {
    'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
    'Email not confirmed': 'Confirmez d’abord votre adresse : cliquez sur le lien reçu par e-mail.',
    'User already registered': 'Un compte existe déjà avec cette adresse. Connectez-vous.'
  };
  async function soumettre(f) {
    const msg = f.querySelector('.cpt-msg'), btn = f.querySelector('button[type=submit]');
    const v = k => (f.elements[k] ? f.elements[k].value.trim() : '');
    const dire = (cl, m) => { msg.className = 'cpt-msg ' + cl; msg.textContent = m; };
    const mode2 = f.dataset.f;
    if (mode2 !== 'nouveau' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) return dire('ko', t('Adresse e-mail invalide.'));
    if ((mode2 === 'inscription' || mode2 === 'nouveau') && f.elements.mdp.value.length < 8) return dire('ko', t('Le mot de passe doit contenir au moins 8 caractères.'));
    if (mode2 === 'inscription' && !v('nom')) return dire('ko', t('Indiquez votre prénom.'));
    btn.disabled = true; dire('', t('Un instant…'));
    try {
      await charger();
      let r;
      if (mode2 === 'connexion') r = await sb.auth.signInWithPassword({ email: v('email'), password: f.elements.mdp.value });
      else if (mode2 === 'inscription') {
        store.set('ya-nom', v('nom'));
        r = await sb.auth.signUp({ email: v('email'), password: f.elements.mdp.value, options: { data: { nom: v('nom') }, emailRedirectTo: PAGE } });
        if (!r.error) { envoye = 'Un lien de confirmation a été envoyé à ' + v('email') + '. Cliquez dessus pour activer votre compte, puis connectez-vous.'; dessiner(); return; }
      } else if (mode2 === 'oubli') {
        r = await sb.auth.resetPasswordForEmail(v('email'), { redirectTo: PAGE });
        if (!r.error) { envoye = 'Si un compte existe avec ' + v('email') + ', un lien pour choisir un nouveau mot de passe vient d’être envoyé.'; dessiner(); return; }
      } else if (mode2 === 'nouveau') {
        r = await sb.auth.updateUser({ password: f.elements.mdp.value });
        if (!r.error) { recuperation = false; Y.toast(t('Mot de passe modifié.')); dessiner(); return; }
      }
      if (r.error) throw r.error;
    } catch (err) {
      dire('ko', t(MSG[err.message] || (err.status === 429 ? 'Trop de tentatives : réessayez dans quelques minutes.' : 'Une erreur est survenue. Vérifiez votre connexion et réessayez.')));
      btn.disabled = false;
    }
  }

  Y.onMount('tableau', root => {
    const page = root.querySelector('.dash'); if (!page) return;
    const box = document.createElement('section'); box.id = 'compte'; box.className = 'compte';
    page.insertBefore(box, page.firstChild);
    dessiner();
    if (!sb) demarrer();
  });

  // Au chargement : on ne contacte Supabase que si l'appareil a déjà une session ou revient d'un lien e-mail
  let deja = false; try { deja = !!localStorage.getItem(CLE_SESSION); } catch (e) {}
  if (deja || jetons) demarrer();
});
