(function () {
  const VERSION = ((document.currentScript && document.currentScript.src) || '').split('?v=')[1] || '';
  const FLOTTANT = /[?&]bulle=1(&|$)/.test(location.search);
  if (FLOTTANT) document.documentElement.setAttribute('data-bulle', '');
  const FENETRE = FLOTTANT && /[?&]fenetre=1(&|$)/.test(location.search) && window.parent !== window;
  const FENETRE_CID = FENETRE ? location.hash.slice(10) : null;
  if (FENETRE) document.documentElement.setAttribute('data-fenetre', '');
  window.YA_PLUGINS = window.YA_PLUGINS || [];
  window.YA_PLUGINS.push(function (Y) {
    const { t, T, store } = Y;
    const CFG = window.YASupa ? window.YASupa.CFG : null;
    const COLS = 'id,conversation_id,auteur_id,type,contenu,cree_le,modifie_le,supprime_le,reponse_a,epingle_le,transfere,message_pieces(id,chemin,mime,taille,largeur,hauteur,duree,onde,nom,vignette),message_reactions(user_id,emoji)';
    const BUCKET = 'chat-pieces', MAX = 2000, PAGE = 40, MAX_IMAGES = 4;
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    const SVG = {
      msg: '<path d="M4 5h16v11H8l-4 4z"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      groupe: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>',
      retour: '<path d="M15 5 8 12l7 7"/>',
      infos: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
      envoyer: '<path d="M4 12 20 4l-6 16-3-7z"/>',
      image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
      x: '<path d="M6 6l12 12M18 6 6 18"/>',
      transferer: '<path d="M15 6.500 20.500 12 15 17.500"/><path d="M20 12H9.500a6 6 0 0 0-6 6v.5"/>',
      repondre: '<path d="M9 6.5 3.500 12 9 17.500"/><path d="M4 12h10.500a6 6 0 0 1 6 6v.5"/>',
      epingle: '<path d="M12 16.500V21M8 3.500h8M9.500 3.500v6L6 13.500v3h12v-3l-3.500-4v-6"/>',
      loupe: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
      plus3: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
      joindre: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
      video: '<rect x="3" y="6" width="12" height="12" rx="2.5"/><path d="m15 10.5 6-3.5v10l-6-3.5"/>',
      pdf: '<path d="M6 2.5h8l5 5v14H6z"/><path d="M14 2.5v5h5M9 13h6M9 17h4"/>',
      lien: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500"/>',
      charger: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.500-4.500M5 20h14"/>',
      telephone: '<path d="M6.5 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 5.500 5.500l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>',
      raccrocher: '<path d="M3 14.500c5-5 13-5 18 0l-2 2.800-4-1.600v-2.400a11 11 0 0 0-6 0v2.400l-4 1.600z" fill="currentColor"/>',
      microOff: '<path d="M9 5.800A3 3 0 0 1 15 6v5M9 9v2a3 3 0 0 0 4.500 2.600M5.500 11.500a6.500 6.500 0 0 0 10.500 5M18.500 11.500a6 6 0 0 1-.4 2.200M12 18v3M4 4l16 16"/>',
      videoOff: '<path d="M10 6h3a2.500 2.500 0 0 1 2.500 2.500V11l5.500-4v10M15 16.500a2.500 2.500 0 0 1-2 1H5.500A2.500 2.500 0 0 1 3 15V8.500A2.500 2.500 0 0 1 4.500 6.200M4 4l16 16"/>',
      tourner: '<path d="M4 11a8 8 0 0 1 14-4.500L20 8.500M20 4v4.500h-4.500M20 13a8 8 0 0 1-14 4.500L4 15.500M4 20v-4.500h4.500"/>',
      reduire: '<path d="M9 4v5H4M15 20v-5h5M9 9 4 4M15 15l5 5"/>',
      ecran: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6M12 14V8m0 0-3 3m3-3 3 3"/>',
      main: '<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V5.500a1.500 1.500 0 0 1 3 0V12V8.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.500a6 6 0 0 1-4.800-2.400L3.800 14.500a1.500 1.500 0 0 1 2.300-1.900L7 13.500"/>',
      grille: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
      inviter: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M18.500 8v6M15.500 11h6"/>',
      micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
      lire: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
      pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3.4"/>',
      bulle: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-2.6A7.5 7.5 0 1 1 20 11.5z"/><path d="M9.5 14.5l5-5M11 9.5h3.5V13"/>',
      reduire: '<path d="M6 12h12"/>',
      agrandir: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
      calendrier: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.500 3v4"/>',
      enreg: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
      sondage: '<path d="M5 20v-8M12 20V4M19 20v-5"/>',
      perdu: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.5"/>',
      crayon: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
      corbeille: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5M13.5 11v5"/>',
      smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>',
      reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
      cloche: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/>'
    };
    const svg = n => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); s.setAttribute('class', 'msg-ic');
      s.innerHTML = SVG[n] || '';
      return s;
    };
    const el = (tag, cls, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; return e; };
    const bouton = (cls, label, icone, texte) => {
      const b = el('button', cls); b.type = 'button';
      if (icone) b.appendChild(svg(icone));
      if (texte) b.appendChild(el('span', null, texte));
      if (label) { b.setAttribute('aria-label', label); b.title = label; }
      return b;
    };
    const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));
    const loc = () => ({ fr: 'fr-FR', en: 'en-US', es: 'es-ES', ar: 'ar-TN' }[Y.lang()] || 'fr-FR');
    const heure = d => { try { return new Date(d).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    const jourDe = d => { const x = new Date(d); return x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate(); };
    const libelleJour = d => {
      const x = new Date(d), auj = new Date(), hier = new Date(Date.now() - 864e5);
      if (jourDe(x) === jourDe(auj)) return t('Aujourd’hui');
      if (jourDe(x) === jourDe(hier)) return t('Hier');
      try { return x.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return ''; }
    };
    const quand = d => {
      if (!d) return '';
      const x = new Date(d);
      if (jourDe(x) === jourDe(new Date())) return heure(d);
      try { return x.toLocaleDateString(loc(), Date.now() - x < 6 * 864e5 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
    };
    const urlPhoto = chemin => (chemin && CFG && /^[0-9a-f-]{36}\/[\w.-]{1,80}$/.test(chemin) ? CFG.url + '/storage/v1/object/public/avatars/' + chemin.split('/').map(encodeURIComponent).join('/') : '');
    const initiales = nom => String(nom || '?').trim().split(/\s+/).slice(0, 2).map(m => m[0] || '').join('').toUpperCase() || '?';
    const avatar = (nom, photo, groupe, taille) => {
      const a = el('span', 'msg-av' + (groupe ? ' msg-av--groupe' : '') + (taille ? ' msg-av--' + taille : ''));
      a.setAttribute('aria-hidden', 'true');
      const u = groupe ? '' : urlPhoto(photo);
      if (u) { const i = el('img'); i.src = u; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.onerror = () => { i.remove(); a.textContent = initiales(nom); }; a.appendChild(i); }
      else if (groupe) a.appendChild(svg('groupe'));
      else a.textContent = initiales(nom);
      return a;
    };
    const ERREURS = {
      'YA:indisponible': 'Ce fichier n’est plus disponible.',
      'YA:epingles_trop': '3 messages épinglés au maximum. Désépinglez-en un d’abord.',
      'YA:reaction': 'Impossible de réagir à ce message.',
      'YA:vocal': 'Vocal refusé. Réenregistrez-le.',
      'YA:limite_vocaux': 'Limite de vocaux atteinte : 60 par heure, 200 par jour.',
      'YA:limite_videos': 'Limite de vidéos atteinte : 10 par heure, 30 par jour.',
      'YA:limite_fichiers': 'Limite de PDF atteinte : 20 par heure, 60 par jour.',
      'YA:fichier': 'Fichier refusé : format, poids ou limite du jour dépassée.',
      'YA:occupe': 'Cette personne est déjà en appel.',
      'YA:deja_appel': 'Vous êtes déjà en appel sur un autre appareil.',
      'YA:debit_appels': 'Trop d’appels. Réessayez dans quelques minutes.',
      'YA:appel_groupe': 'Les appels ne sont possibles qu’à deux.',
      'YA:seance': 'Vérifiez le titre, la date et la durée du cours.',
      'YA:seances_trop': 'Trop de cours programmés ou de modifications. Réessayez plus tard.',
      'YA:reunion_appel': 'Cette personne vient d’être appelée. Réessayez dans un instant.',
      'YA:reunion_verrou': 'La réunion est verrouillée par l’organisateur.',
      'YA:reunion_pleine': 'La réunion est complète (8 personnes).',
      'YA:reunion_exclu': 'L’organisateur vous a retiré de cette réunion.',
      'YA:reunion_finie': 'Cette réunion est terminée.',
      'YA:reunion_micro': 'Le micro est réservé. Levez la main pour demander la parole.',
      'YA:reunion_camera': 'L’organisateur a réservé les caméras.',
      'YA:reunion_partage_pris': 'Quelqu’un partage déjà son écran.',
      'YA:reunion_partage': 'Le partage est réservé à l’organisateur.',
      'YA:invitation': 'Envoyez d’abord une invitation à cette personne.',
      'YA:invitation_longue': 'Message d’invitation trop long : 200 caractères au maximum.',
      'YA:debit_invitations': 'Trop d’invitations envoyées aujourd’hui. Réessayez demain.',
      'YA:vide': 'Écrivez un message ou ajoutez une image.',
      'YA:trop_long': 'Message trop long : 2 000 caractères au maximum.',
      'YA:debit': 'Vous envoyez trop de messages. Patientez une minute.',
      'YA:debit_conversations': 'Trop de nouvelles conversations en une heure. Réessayez plus tard.',
      'YA:debit_groupes': 'Vous avez créé 5 groupes aujourd’hui. Réessayez demain.',
      'YA:bloque': 'Impossible : l’un de vous a bloqué l’autre.',
      'YA:desactive': 'Votre compte est suspendu : la messagerie est indisponible.',
      'YA:destinataire': 'Ce compte n’est plus disponible.',
      'YA:introuvable': 'Ce compte n’est plus disponible.',
      'YA:non_membre': 'Vous ne faites plus partie de cette conversation.',
      'YA:droits': 'Vous n’avez pas les droits pour cette action.',
      'YA:groupe_plein': 'Un groupe compte 50 membres au maximum.',
      'YA:membres': 'Choisissez au moins un membre.',
      'YA:titre': 'Le nom du groupe doit compter de 1 à 60 caractères.',
      'YA:trop_images': '4 images au maximum par message.',
      'YA:limite_images': 'Limite d’images atteinte : 30 par heure, 100 par jour.',
      'YA:piece_invalide': 'Image refusée. Réessayez avec une photo JPEG, PNG ou WebP.',
      'YA:soi_meme': 'Action impossible sur votre propre compte.',
      'YA:connexion': 'Connectez-vous pour accéder à vos messages.'
    };
    const erreur = e => {
      const m = String((e && (e.message || e.error_description)) || e || '');
      const k = Object.keys(ERREURS).find(c => m.includes(c));
      if (k) return t(ERREURS[k]);
      if (/fetch|network|Failed|Load failed|hors ligne/i.test(m)) return t('Connexion perdue. Vérifiez votre réseau, puis réessayez.');
      return t('Impossible pour le moment. Réessayez.');
    };

    const M = {
      sb: null, moi: null, jeton: null, demarre: false, rt: null, canal: null, etatRt: 'off', dejaAbonne: false,
      liste: null, chargementListe: null, ouverte: null, fils: new Map(), membres: new Map(), urls: new Map(),
      brouillons: new Map(), reponses: new Map(), epingles: new Map(), rangs: new Map(), cherche: null, places: new Map(), pieces: [], vue: null, recherche: '', resultats: [], groupe: null, infos: false, envoiImages: null
    };

    const RAPIDES = ['❤️', '😂', '😮', '😢', '😡', '👍'];
    const EMOJIS = [...RAPIDES, '👎', '🔥', '👏', '🎉', '💯', '🙏', '✅', '❌', '💡', '🤔', '👀', '😍', '🥳', '😅', '💪', '🚀', '⚙️', '📐'];
    const FONDS = [['', 'Classique'], ['quadrille', 'Papier quadrillé'], ['plan', 'Plan technique'], ['engrenages', 'Engrenages'], ['aurore', 'Aurore'], ['sable', 'Sable'], ['nuit', 'Nuit étoilée'], ['photo', 'Ma photo']];
    const COULEURS = [['', 'Bleu Academy'], ['marine', 'Marine'], ['or', 'Or'], ['vert', 'Vert'], ['violet', 'Violet'], ['rose', 'Rose'], ['orange', 'Orange'], ['graphite', 'Graphite']];
    const TAILLES = [['petit', 'Petit'], ['', 'Normal'], ['grand', 'Grand'], ['tresgrand', 'Très grand']];
    const lirePrefs = () => { const p = store.get('ya-msg-prefs', null); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; };
    const pref = (k, d) => { const v = lirePrefs()[k]; return v === undefined ? d : v; };
    const ecrirePref = (k, v) => { const p = lirePrefs(); p[k] = v; store.set('ya-msg-prefs', p); };
    const parConv = cid => { const c = pref('conv', {}); return (cid && c && c[cid]) || {}; };
    const apparence = (k, cid) => { const l = k === 'fond' ? FONDS : COULEURS, x = parConv(cid)[k], v = x === undefined ? pref(k, '') : x; return l.some(f => f[0] === v) ? v : ''; };
    const photoFond = () => { const v = store.get('ya-msg-fond', ''); return typeof v === 'string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ''; };
    function habiller(noeud, cid) {
      if (!noeud) return;
      const fond = apparence('fond', cid), photo = fond === 'photo' ? photoFond() : '';
      const mettre = (k, v) => { if (v) noeud.dataset[k] = v; else delete noeud.dataset[k]; };
      mettre('fond', fond === 'photo' && !photo ? '' : fond);
      mettre('teinte', apparence('teinte', cid));
      mettre('taille', TAILLES.some(x => x[0] === pref('taille', '')) ? pref('taille', '') : '');
      noeud.classList.toggle('msg-compact', !!pref('compact', false));
      noeud.style.backgroundImage = photo ? 'url("' + photo + '")' : '';
    }
    const rhabiller = () => M.groupe || habiller(document.querySelector('.msg-fil'), M.ouverte);
    let audio = null;
    function sonner() {
      if (FENETRE || !pref('son', false)) return;
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume();
        const d = audio.currentTime;
        [[660, 0], [880, 0.11]].forEach(([f, q]) => {
          const o = audio.createOscillator(), g = audio.createGain();
          o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, d + q); g.gain.exponentialRampToValueAtTime(0.12, d + q + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, d + q + 0.22);
          o.connect(g); g.connect(audio.destination); o.start(d + q); o.stop(d + q + 0.25);
        });
      } catch (e) {}
    }

    let cssPret = null;
    const chargerCss = () => {
      if (cssPret) return cssPret;
      cssPret = new Promise(ok => {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/academy-messages.css' + (VERSION ? '?v=' + VERSION : '');
        l.onload = ok; l.onerror = ok; document.head.appendChild(l);
      });
      return cssPret;
    };
    let rtPret = null;
    const chargerRt = () => {
      if (window.YARealtime) return Promise.resolve();
      if (rtPret) return rtPret;
      rtPret = new Promise((ok, ko) => {
        const s = document.createElement('script'); s.src = 'js/vendor/supabase-realtime-2.120.0.js' + (VERSION ? '?v=' + VERSION : ''); s.async = true;
        s.onload = ok; s.onerror = () => { rtPret = null; s.remove(); ko(new Error('temps réel')); };
        document.head.appendChild(s);
      });
      return rtPret;
    };

    const btnEntete = document.getElementById('msgBtn');
    function majBadge() {
      majFenetres();
      const n = (M.liste || []).reduce((s, c) => s + (c.non_lus || 0), 0) + (M.invits || []).filter(i => i.recue).length;
      if (btnEntete) {
        btnEntete.hidden = !M.moi;
        const b = btnEntete.querySelector('.notif-n');
        if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n); }
        btnEntete.setAttribute('aria-label', t('Messages') + (n ? ' (' + n + ' ' + t(n > 1 ? 'non lus' : 'non lu') + ')' : ''));
      }
    }

    async function demarrer() {
      if (M.demarre || !Y.compte || !CFG) return;
      M.demarre = true;
      try { M.sb = await Y.compte.client(); } catch (e) { M.demarre = false; return; }
      let s = null;
      try { s = (await M.sb.auth.getSession()).data.session; } catch (e) {}
      if (s) ouvrirSession(s);
      M.sb.auth.onAuthStateChange((ev, se) => {
        if (ev === 'SIGNED_OUT' || !se) { if (M.moi) arreter(); return; }
        if (se.user.id !== M.moi) { arreter(); ouvrirSession(se); return; }
        M.jeton = se.access_token;
        if (M.rt) M.rt.setAuth(se.access_token);
      });
    }
    function ouvrirSession(s) {
      M.moi = s.user.id; M.jeton = s.access_token;
      chargerCss();
      majBadge();
      rafraichirListe();
      connecterRt();
      chargerSeances().then(x => { x.charger().catch(() => {}); if (estVue() && M.ouverte) dessinerFil(); }).catch(() => {});
      if (estVue()) dessiner();
    }
    function arreter() {
      if (M.rt) { try { M.rt.removeAllChannels(); M.rt.disconnect(); } catch (e) {} }
      M.rt = null; M.canal = null; M.etatRt = 'off'; M.dejaAbonne = false;
      M.moi = null; M.jeton = null; M.liste = null; M.invits = []; M.accuses = new Map(); M.ouverte = null; M.fils.clear(); M.membres.clear(); M.urls.clear(); M.brouillons.clear(); M.places.clear();
      if (moteur && moteur.enCours()) moteur.raccrocher();
      if (salle && salle.enCours()) salle.fermer();
      M.reunions = new Map(); if (seances) seances.vider();
      viderPieces(); annulerVocal(); arreterLecture(); VOCAUX.forEach(u => URL.revokeObjectURL(u)); VOCAUX.clear();
      majBadge();
      if (estVue()) dessiner();
    }

    const RELAIS = new Set(), page = () => document.visibilityState === 'visible' && !window.__yaCachee;
    const GESTES = { messages: p => recu(p), message_reactions: p => reactionRecue(p.new), accuses: p => accuseRecu(p.new), effacements: p => effacementRecu(p.new), reprise: () => resynchroniser() };
    const relayer = (table, p) => RELAIS.forEach(f => { try { f(table, p); } catch (e) { RELAIS.delete(f); } });
    async function connecterRt() {
      if (FENETRE) {
        let r = null; try { r = window.parent.__yaRelais; } catch (e) {}
        if (!r || M.canal || !M.moi) return;
        const f = (table, p) => { if (M.moi && GESTES[table]) GESTES[table](p); };
        r.ajouter(f); M.canal = {}; M.etatRt = 'ok'; window.addEventListener('pagehide', () => r.retirer(f)); return;
      }
      if (M.canal || !M.moi) return;
      try { await chargerRt(); } catch (e) { M.etatRt = 'hors'; etatConnexion(); return; }
      if (!M.moi || M.canal) return;
      M.rt = new window.YARealtime.RealtimeClient(CFG.url.replace(/^http/, 'ws') + '/realtime/v1', { params: { apikey: CFG.cle } });
      M.rt.setAuth(M.jeton);
      const canal = M.rt.channel('ya-messages-' + M.moi);
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, p => { recu(p); relayer('messages', p); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, p => { reactionRecue(p.new); relayer('message_reactions', p); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'accuses' }, p => { accuseRecu(p.new); relayer('accuses', p); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'invitations' }, p => invitationRecue(p));
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'effacements' }, p => { effacementRecu(p.new); relayer('effacements', p); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'reunions' }, p => reunionRecue(p.new));
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'reunion_membres' }, p => { if (!p.new || !p.new.user_id) return; if (salle) salle.majMembre(p.new); if (moteur && p.new.user_id === M.moi && ['present', 'attente'].includes(p.new.etat)) moteur.finGroupe(p.new.reunion_id); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'reunion_appels' }, p => appelReunion(p.new));
      canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reunion_signaux' }, p => { if (salle && p.new) salle.recevoir(p.new); });
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'appels' }, p => appelRecu(p.new));
      canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'appel_signaux' }, p => { if (moteur && p.new) moteur.recevoir(p.new); });
      canal.subscribe(st => {
        if (st === 'SUBSCRIBED') {
          const reprise = M.dejaAbonne; M.dejaAbonne = true; M.etatRt = 'ok'; etatConnexion();
          if (reprise) { resynchroniser(); relayer('reprise'); }
          chercherAppel(); chercherReunions();
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { M.etatRt = 'reco'; etatConnexion(); }
      });
      M.canal = canal;
    }
    window.addEventListener('pagehide', () => { annulerVocal(); arreterLecture(); if (M.rt) { try { M.rt.removeAllChannels(); M.rt.disconnect(); } catch (e) {} M.rt = null; M.canal = null; } });
    window.addEventListener('pageshow', e => { if (e.persisted && M.moi) { M.dejaAbonne = true; connecterRt(); } });
    window.addEventListener('online', () => { if (M.moi) { resynchroniser(); if (!M.canal) connecterRt(); } });
    document.addEventListener('visibilitychange', () => {
      if (page() && M.ouverte && estVue()) marquerLu(M.ouverte);
    });
    if (FENETRE) window.__yaMontrer = () => { if (M.ouverte && estVue() && document.querySelector('.msg-flux')) { dessinerFil(true); marquerLu(M.ouverte); } };

    let moteur = null, moteurPret = null, salle = null, sallePrete = null, partageO = null;
    const script = nom => new Promise((ok, ko) => {
      const s = document.createElement('script'); s.src = 'js/academy/academy-' + nom + '.js' + (VERSION ? '?v=' + VERSION : ''); s.async = true;
      s.onload = ok; s.onerror = () => { s.remove(); ko(new Error('hors ligne')); }; document.head.appendChild(s);
    });
    const chargerPartage = async () => { if (!window.YAPartage) await script('partage'); return partageO || (partageO = window.YAPartage({ t, el, bouton, toast: Y.toast })); };
    const tableur = async (lignes, nom) => {
      const q = x => { let s = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
      const b = new Blob(['\ufeff' + lignes.map(l => l.map(q).join(';')).join('\r\n')], { type: 'text/csv' });
      if (window.YAAndroid && window.YAFichiers) { await window.YAFichiers.enregistrer(b, nom); return; }
      const a = el('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    };
    let bilanO = null;
    const ouvrirBilan = async id => {
      try { if (!window.YABilan) await Promise.all([chargerCss(), script('bilan')]); if (!bilanO) bilanO = window.YABilan({ M, t, el, bouton, avatar, erreur, toast: Y.toast, tableur, heure, libelleJour, loc }); await bilanO.ouvrir(id); } catch (e) { Y.toast(erreur(e)); }
    };
    let seances = null, seancesPretes = null;
    const chargerSeances = () => seancesPretes || (seancesPretes = Promise.all([chargerCss(), script('seances')]).then(() => (seances = window.YASeances({ M, t, el, bouton, svg, erreur, toast: Y.toast, loc, conv, nomConv, reunionDe, ouvrirReunion }))).catch(e => { seancesPretes = null; throw e; }));
    async function envoyerPiece(cid, p) {
      const m = { id: uuid(), conversation_id: cid, auteur_id: M.moi, type: p.genre, contenu: p.texte || '', cree_le: new Date().toISOString(), _local: true, _etat: 'envoi', _cid: cid, _pieces: [p], _apercus: [p], _progression: 0 };
      const fil = M.fils.get(cid); if (fil) fil.items.push(m); if (estVue() && M.ouverte === cid) dessinerFil(true); await transmettre(m);
      if (m._etat === 'echec') { if (fil) fil.items = fil.items.filter(x => x !== m); if (estVue() && M.ouverte === cid) dessinerFil(); throw new Error(m._erreur || t('Envoi impossible.')); }
    }
    if (!FENETRE) window.YAEnvoi = {
      pret: () => !!M.moi && (M.liste || []).some(c => c.type === 'groupe'), envoyer: envoyerPiece,
      choisir: () => {
        if (salle && salle.enCours()) { const r = salle._etat(); return Promise.resolve({ id: r.conv.id, nom: r.conv.titre }); }
        return new Promise(ok => {
          const d = el('dialog', 'msg-dialogue msg-pres-choix'); let v = null; d.setAttribute('aria-label', t('Envoyer à un groupe')); d.appendChild(el('h2', null, t('Envoyer à un groupe')));
          const z = el('div', 'msg-choix-groupes'); (M.liste || []).filter(c => c.type === 'groupe').forEach(c => { const b = bouton('msg-pres-option', '', 'groupe', nomConv(c)); b.dir = 'auto'; b.addEventListener('click', () => { v = { id: c.id, nom: nomConv(c) }; d.close(); }); z.appendChild(b); }); d.appendChild(z);
          const a = el('button', 'btn btn--ghost', t('Annuler')); a.type = 'button'; a.addEventListener('click', () => d.close()); d.appendChild(a); d.addEventListener('close', () => { d.remove(); ok(v); }); document.body.appendChild(d); d.showModal();
        });
      }
    };
    function chargerSalle() {
      if (salle) return Promise.resolve(salle);
      if (!sallePrete) sallePrete = Promise.all([chargerCss(), script('reunion'), chargerPartage(), script('sondage')]).then(([, , partage]) => {
        salle = window.YAReunion({ version: VERSION, envoyerPiece, tableur, partage, M, t, el, bouton, svg, avatar, erreur, toast: Y.toast, mmss, uuid, sonner,
          occupe: () => !!(moteur && moteur.enCours()),
          membre: (cid, uid) => (M.membres.get(cid) || new Map()).get(uid) || { nom: t('Étudiant'), photo: null },
          discussion: cid => { location.hash = 'messages-' + cid; },
          avant: () => { annulerVocal(); arreterLecture(); },
          fini: () => { planifierListe(); chercherReunions(); if (estVue() && M.ouverte) majSaisie(M.ouverte); } });
        return salle;
      }).catch(e => { sallePrete = null; throw e; });
      return sallePrete;
    }
    const ouvrirReunion = c => FENETRE ? versParent(c) : chargerSalle().then(x => x.ouvrir({ id: c.id, titre: nomConv(c) })).catch(e => Y.toast(erreur(e)));
    const reunionDe = cid => (M.reunions || new Map()).get(cid);
    function reunionRecue(r) {
      if (!r || !r.id) return; if (!M.reunions) M.reunions = new Map(); const x = M.reunions.get(r.conversation_id);
      if (r.etat === 'ouverte') M.reunions.set(r.conversation_id, r); else if (x && x.id === r.id) M.reunions.delete(r.conversation_id);
      if (salle) salle.majReunion(r); if (seances) setTimeout(seances.montrer, 0);
      if (moteur && r.etat === 'finie') moteur.finGroupe(r.id);
      if (!!x !== (r.etat === 'ouverte') && estVue()) { dessinerListe(); if (M.ouverte === r.conversation_id) dessinerFil(); }
    }
    async function chercherReunions() {
      if (!M.sb || !M.moi) return;
      const { data, error } = await M.sb.from('reunions').select('*').eq('etat', 'ouverte').limit(50); if (error || !M.moi) return;
      const avant = [...(M.reunions || new Map()).values()].map(r => r.id).join(); M.reunions = new Map((data || []).map(r => [r.conversation_id, r])); if (seances) seances.montrer();
      if (avant !== [...M.reunions.values()].map(r => r.id).join() && estVue()) { dessinerListe(); if (M.ouverte) dessinerFil(); }
    }
    const infoReunion = m => { if (m.type !== 'appel' && m.type !== 'systeme') return null; try { const o = JSON.parse(m.contenu || '{}'); return o.a === 'reunion' ? o : null; } catch (e) { return null; } };
    const texteReunion = o => (o.e === 'debut' ? t('Réunion vidéo') : t('Réunion terminée') + ' · ' + mmss((o.d || 0) * 1000) + ' · ' + (o.n || 0) + ' ' + t(o.n > 1 ? 'participants' : 'participant'));
    function noeudReunion(o, m, c) {
      const b = el('div', 'msg-appel-ligne'); b.appendChild(svg('video'));
      const x = el('span', null, (o.e === 'debut' ? (m.auteur_id === M.moi ? t('Vous') : membreNom(m.conversation_id, m.auteur_id)) + ' · ' : '') + texteReunion(o)); x.dir = 'auto'; x.appendChild(el('small', null, heure(m.cree_le))); b.appendChild(x);
      const r = reunionDe(m.conversation_id); if (c && o.e === 'debut' && r && r.id === o.i) { const j = el('button', 'msg-lien-btn', t('Rejoindre')); j.type = 'button'; j.addEventListener('click', () => ouvrirReunion(c)); b.appendChild(j); }
      if (c && c.type === 'groupe' && c.role !== 'membre' && o.e === 'fin' && o.i && Date.now() - new Date(m.cree_le) < 2592e6) { const j = el('button', 'msg-lien-btn', t('Voir le bilan')); j.type = 'button'; j.addEventListener('click', async () => { j.disabled = true; await ouvrirBilan(o.i); j.disabled = false; }); b.appendChild(j); }
      return b;
    }
    function chargerMoteur() {
      if (moteur) return Promise.resolve(moteur);
      if (!moteurPret) moteurPret = Promise.all([chargerCss(), script('appels'), chargerPartage()]).then(([, , partage]) => {
        moteur = window.YAAppels({ moi: () => (M.ouverte && (M.membres.get(M.ouverte) || new Map()).get(M.moi)) || { nom: t('Vous'), photo: null }, partage, occupe: () => !!(salle && salle.enCours()), M, t, el, bouton, svg, avatar, erreur, toast: Y.toast, mmss, conv, rafraichir: rafraichirListe,
          avant: () => { annulerVocal(); arreterLecture(); },
          fini: () => { planifierListe(); if (estVue() && M.ouverte) majSaisie(M.ouverte); },
          notifier: a => {
            if (document.visibilityState === 'visible' || !store.get('ya-msg-notif', false) || !('Notification' in window) || Notification.permission !== 'granted') return;
            try { a.notif = new Notification(a.nom, { body: t(a.video ? 'Appel vidéo entrant' : 'Appel vocal entrant'), tag: 'ya-appel', requireInteraction: true, icon: 'assets/icons/academy-icon-192.png' }); a.notif.onclick = () => window.focus(); } catch (e) {}
          } });
        return moteur;
      }).catch(e => { moteurPret = null; throw e; });
      return moteurPret;
    }
    async function appelReunion(x) {
      if (!x || !x.reunion_id || !M.moi) return;
      if (salle) salle.majAppel(x);
      if (x.user_id !== M.moi) return;
      if (x.etat !== 'sonne') { if (moteur) moteur.finGroupe(x.reunion_id); return; }
      if (Date.now() - new Date(x.cree_le) > 45000 || (salle && salle.enCours())) return;
      let r = [...(M.reunions || new Map()).values()].find(z => z.id === x.reunion_id); if (!r) { await chercherReunions(); r = [...(M.reunions || new Map()).values()].find(z => z.id === x.reunion_id); }
      if (!r) return; if (!conv(r.conversation_id)) await rafraichirListe(); const c = conv(r.conversation_id); if (!c || !M.moi) return;
      if (!M.membres.has(c.id)) { const { data } = await M.sb.rpc('membres_conversation', { p_conversation: c.id }); if (data) M.membres.set(c.id, new Map(data.map(z => [z.user_id, z]))); }
      const m = await chargerMoteur(); m.groupe({ reunion: x.reunion_id, titre: nomConv(c), de: membreNom(c.id, x.de_id), rejoindre: () => ouvrirReunion(c) });
    }
    function appelRecu(l) {
      if (!l || !l.id || !M.moi) return;
      if (moteur) moteur.maj(l);
      else if (l.etat === 'sonne' && l.appele_id === M.moi) chargerMoteur().then(x => x.maj(l)).catch(() => {});
    }
    async function chercherAppel() {
      if (!M.sb || !M.moi) return;
      const { data } = await M.sb.from('appels').select('*').eq('appele_id', M.moi).eq('etat', 'sonne').order('cree_le', { ascending: false }).limit(1);
      if (data && data[0]) appelRecu(data[0]);
      const g = await M.sb.from('reunion_appels').select('*').eq('user_id', M.moi).eq('etat', 'sonne').order('cree_le', { ascending: false }).limit(1);
      if (g.data && g.data[0]) appelReunion(g.data[0]).catch(() => {});
    }
    const versParent = c => { window.parent.location.hash = 'messages-' + c.id; };
    const lancerAppel = (c, video) => FENETRE ? versParent(c) : chargerMoteur().then(x => x.appeler(c, video)).catch(e => Y.toast(erreur(e)));
    const infoAppel = m => { if (m.type !== 'appel' && m.type !== 'systeme') return null; try { const o = JSON.parse(m.contenu || '{}'); return o.a === 'appel' ? o : null; } catch (e) { return null; } };
    function texteAppel(o) {
      const sortant = o.u === M.moi;
      if (o.e === 'manque') return t(sortant ? 'Pas de réponse' : o.v ? 'Appel vidéo manqué' : 'Appel vocal manqué');
      if (o.e === 'refuse') return t('Appel refusé');
      return t(o.v ? 'Appel vidéo' : 'Appel vocal') + ' · ' + mmss((o.d || 0) * 1000);
    }
    function noeudAppel(o, m, c) {
      const b = el('div', 'msg-appel-ligne' + (o.e === 'manque' && o.u !== M.moi ? ' manque' : ''));
      b.appendChild(svg(o.v ? 'video' : 'telephone'));
      const x = el('span', null, texteAppel(o)); x.appendChild(el('small', null, heure(m.cree_le))); b.appendChild(x);
      if (c && c.type === 'direct' && !c.bloque && !c.autre_inactif) { const r = el('button', 'msg-lien-btn', t('Rappeler')); r.type = 'button'; r.addEventListener('click', () => lancerAppel(c, !!o.v)); b.appendChild(r); }
      return b;
    }

    let minuterieListe = null;
    const planifierListe = () => { clearTimeout(minuterieListe); minuterieListe = setTimeout(rafraichirListe, 500); };
    async function rafraichirListe() {
      if (!M.sb || !M.moi) return;
      if (M.chargementListe) return M.chargementListe;
      M.chargementListe = (async () => {
        const [{ data, error }, inv] = await Promise.all([M.sb.rpc('mes_conversations'), M.sb.rpc('mes_invitations').then(x => x, () => ({}))]);
        if (error) throw error;
        M.liste = data || []; if (seances) seances.montrer(); if (!inv.error) M.invits = inv.data || [];
        rouvrirFenetres();
        if (M.liste.some(c => c.type === 'direct' && c.non_lus)) accuserReception();
        majBadge();
        if (estVue()) dessinerListe();
      })().catch(e => { if (estVue() && !M.liste) etatListe(erreur(e)); }).finally(() => { M.chargementListe = null; });
      return M.chargementListe;
    }

    let minuterieRecu = null;
    function accuserReception() { clearTimeout(minuterieRecu); minuterieRecu = setTimeout(() => { if (M.sb && M.moi) M.sb.rpc('marquer_recu').then(() => {}, () => {}); }, 900); }
    const accusesDe = cid => { if (!M.accuses) M.accuses = new Map(); if (!M.accuses.has(cid)) M.accuses.set(cid, new Map()); return M.accuses.get(cid); };
    function accuseRecu(a) {
      if (!a || !a.conversation_id || a.user_id === M.moi) return;
      accusesDe(a.conversation_id).set(a.user_id, a);
      if (estVue() && M.ouverte === a.conversation_id) majStatut();
    }
    function texteStatut(m) {
      const c = conv(m.conversation_id), d = new Date(m.cree_le).getTime(), l = [...accusesDe(m.conversation_id).values()], apres = x => x && new Date(x).getTime() >= d;
      const vus = l.filter(a => apres(a.lu_le));
      if (c && c.type === 'groupe') {
        const noms = vus.filter(a => { const x = (M.membres.get(c.id) || new Map()).get(a.user_id); return x && x.actif; }).map(a => membreNom(c.id, a.user_id).split(' ')[0]);
        if (!noms.length) return t('Envoyé');
        if (noms.length >= c.membres - 1) return t('Vu par tous');
        return t('Vu par') + ' ' + noms.slice(0, 3).join(', ') + (noms.length > 3 ? ' +' + (noms.length - 3) : '');
      }
      if (vus.length) return t('Vu') + ' · ' + heure(vus[0].lu_le);
      return t(l.some(a => apres(a.recu_le)) ? 'Reçu' : 'Envoyé');
    }
    function majStatut() {
      const n = document.querySelector('.msg-flux .msg-statut.ok'), fil = M.fils.get(M.ouverte); if (!n || !fil) return;
      const m = fil.items.find(x => x.id === n.closest('.msg-b').dataset.id); if (m) { const x = texteStatut(m); if (n.textContent !== x) n.textContent = x; }
    }
    function invitationRecue(p) {
      const i = p.new; if (!i || !i.id) return;
      planifierListe();
      if (p.eventType === 'INSERT' && i.a_id === M.moi) { sonner(); Y.toast(t('Nouvelle invitation dans Messages.'), 5000); }
      else if (i.etat === 'acceptee' && i.de_id === M.moi) Y.toast(t('Votre invitation a été acceptée.'), 5000);
    }

    const conv = id => (M.liste || []).find(c => c.id === id);
    const nomConv = c => (c ? (c.type === 'groupe' ? c.titre : c.autre_nom) || t('Compte supprimé') : '');
    const membreNom = (cid, uid) => { const m = (M.membres.get(cid) || new Map()).get(uid); return m ? m.nom : t('Compte supprimé'); };

    function texteSysteme(contenu) {
      let o = {}; try { o = JSON.parse(contenu || '{}'); } catch (e) {}
      const r = (gabarit, v) => t(gabarit).replace('{a}', v.par || t('Étudiant')).replace('{b}', v.cible || '').replace('{t}', v.titre || '');
      switch (o.a) {
        case 'creation': return r('{a} a créé le groupe « {t} »', o);
        case 'ajout': return r('{a} a ajouté {b}', o);
        case 'retrait': return r('{a} a retiré {b}', o);
        case 'depart': return r('{a} a quitté le groupe', o);
        case 'titre': return r('{a} a renommé le groupe en « {t} »', o);
        case 'role': return r(o.role === 'admin' ? '{a} a nommé {b} administrateur' : '{a} a retiré le rôle d’administrateur à {b}', o);
        default: return '';
      }
    }
    function apercu(c) {
      if (!c.dernier_id) return t('Nouvelle conversation');
      if (c.dernier_supprime) return t('Message supprimé');
      const se = seances && seances.info({ type: c.dernier_type, contenu: c.dernier_contenu }); if (se) return seances.texte(se);
      const ap = infoAppel({ type: c.dernier_type, contenu: c.dernier_contenu }); if (ap) return (ap.v ? '🎥 ' : '📞 ') + texteAppel(ap);
      const ru = infoReunion({ type: c.dernier_type, contenu: c.dernier_contenu }); if (ru) return '🎥 ' + texteReunion(ru);
      if (c.dernier_type === 'systeme') return texteSysteme(c.dernier_contenu);
      if (c.dernier_type === 'audio') return (c.dernier_auteur_id === M.moi ? t('Vous') + ' : ' : c.type === 'groupe' ? (c.dernier_auteur || t('Étudiant')).split(' ')[0] + ' : ' : '') + '🎤 ' + t('Message vocal');
      const AUTRES = { video: ['🎬 ', 'Vidéo'], fichier: ['📄 ', 'Document PDF'] }[c.dernier_type];
      const txt = AUTRES ? AUTRES[0] + (c.dernier_contenu || t(AUTRES[1])) : c.dernier_type === 'image' ? (c.dernier_contenu || t('Image')) : c.dernier_contenu;
      const qui = c.dernier_auteur_id === M.moi ? t('Vous') : c.type === 'groupe' ? (c.dernier_auteur || t('Étudiant')).split(' ')[0] : '';
      return (qui ? qui + ' : ' : '') + (c.dernier_type === 'image' ? '🖼 ' : '') + txt.replace(/\s+/g, ' ');
    }

    async function chargerFil(cid, plusAnciens) {
      const fil = M.fils.get(cid) || { items: [], fin: false, charge: false, enCours: false, erreur: null };
      M.fils.set(cid, fil);
      if (fil.enCours) return;
      fil.enCours = true;
      try {
        let q = M.sb.from('messages').select(COLS)
          .eq('conversation_id', cid).order('cree_le', { ascending: false }).limit(PAGE);
        const premier = fil.items.find(m => !m._local);
        if (plusAnciens && premier) q = q.lt('cree_le', premier.cree_le);
        const [r, mb] = await Promise.all([q, (!M.membres.has(cid) || !plusAnciens) ? M.sb.rpc('membres_conversation', { p_conversation: cid }) : Promise.resolve(null)]);
        if (r.error) throw r.error;
        if (mb && !mb.error) M.membres.set(cid, new Map((mb.data || []).map(x => [x.user_id, x])));
        if (!plusAnciens) { const [ac, ep] = await Promise.all([M.sb.from('accuses').select('conversation_id,user_id,recu_le,lu_le').eq('conversation_id', cid), M.sb.from('messages').select(COLS).eq('conversation_id', cid).not('epingle_le', 'is', null).is('supprime_le', null).order('epingle_le', { ascending: false }).limit(3)]); if (!ep.error) M.epingles.set(cid, ep.data || []); (ac.data || []).forEach(a => { if (a.user_id !== M.moi) accusesDe(cid).set(a.user_id, a); }); }
        const recus = (r.data || []).reverse();
        if (!plusAnciens || !fil.charge) fil.fin = recus.length < PAGE;
        else if (recus.length < PAGE) fil.fin = true;
        recus.forEach(m => integrer(fil, m)); await completerCites(cid);
        fil.charge = true; fil.erreur = null;
      } catch (e) { fil.erreur = erreur(e); }
      fil.enCours = false;
    }
    function integrer(fil, m) {
      const i = fil.items.findIndex(x => x.id === m.id);
      if (i >= 0) { const avant = fil.items[i]; fil.items[i] = Object.assign({}, m, { contenu: m.contenu == null ? avant.contenu : m.contenu, reponse_a: m.reponse_a || avant.reponse_a, message_pieces: m.message_pieces || avant.message_pieces, message_reactions: m.message_reactions || avant.message_reactions, _apercus: avant._apercus }); return; }
      fil.items.push(m);
      fil.items.sort((a, b) => (a.cree_le < b.cree_le ? -1 : a.cree_le > b.cree_le ? 1 : 0));
    }
    async function completerCites(cid) {
      const fil = M.fils.get(cid); if (!fil) return; const c = fil.cites = fil.cites || new Map(), la = new Set(fil.items.map(m => m.id));
      const ids = [...new Set(fil.items.map(m => m.reponse_a).filter(id => id && !la.has(id) && !c.has(id)))].slice(-150); if (!ids.length) return;
      const { data, error } = await M.sb.from('messages').select(COLS).in('id', ids).then(x => x, e => ({ error: e })); if (error) return;
      ids.forEach(id => c.set(id, null)); (data || []).forEach(m => c.set(m.id, m));
    }
    const citation = (cid, id) => { const f = M.fils.get(cid); return (f && (f.items.find(x => x.id === id) || (f.cites && f.cites.get(id)))) || null; };
    const auteurDe = m => (m.auteur_id === M.moi ? t('Vous') : membreNom(m.conversation_id, m.auteur_id));
    const GENRES = { audio: ['🎤', 'Message vocal'], video: ['🎬', 'Vidéo'], fichier: ['📄', 'Document PDF'], image: ['🖼', 'Image'] };
    function resume(m) {
      if (!m) return t('Message indisponible'); if (m.supprime_le) return t('Message supprimé');
      const g = GENRES[m.type], x = (m.message_pieces || m._apercus || [])[0], tx = String(m.contenu || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      return g ? g[0] + ' ' + (tx || (m.type === 'fichier' && x && x.nom) || t(g[1])) : tx;
    }
    const citable = m => !!m && !m._local && !m.supprime_le && !['systeme', 'appel'].includes(m.type);
    function noterEpingle(m) {
      const l = M.epingles.get(m.conversation_id); if (!l || m.epingle_le === undefined && !m.supprime_le) return;
      const a = l.find(x => x.id === m.id), s = l.filter(x => x.id !== m.id);
      if (m.epingle_le && !m.supprime_le) { s.push(Object.assign({}, a, m, { message_pieces: m.message_pieces || (a && a.message_pieces) })); if (!a) M.rangs.delete(m.conversation_id); }
      M.epingles.set(m.conversation_id, s.sort((x, y) => Date.parse(y.epingle_le) - Date.parse(x.epingle_le)).slice(0, 3));
    }
    async function epingler(m) {
      const pose = !m.epingle_le, { data, error } = await M.sb.rpc('epingler_message', { p_message: m.id, p_epingler: pose }).then(x => x, e => ({ error: e }));
      if (error) { Y.toast(erreur(error)); return; }
      const fil = M.fils.get(m.conversation_id), n = (fil && fil.items.find(x => x.id === m.id)) || m; n.epingle_le = pose ? data : null; noterEpingle(n);
      if (estVue() && M.ouverte === m.conversation_id) dessinerFil(); Y.toast(t(pose ? 'Message épinglé.' : 'Message désépinglé.'));
    }
    function dessinerEpingles(z, cid) {
      const l = M.epingles.get(cid) || []; z.textContent = ''; z.hidden = !l.length; if (!l.length) return;
      const i = (M.rangs.get(cid) || 0) % l.length, b = el('button', 'msg-epingle'), d = el('span', 'msg-epingle-txt'), s = el('span', null, resume(l[i])); b.type = 'button'; s.dir = 'auto';
      d.appendChild(el('b', null, t('Message épinglé') + (l.length > 1 ? ' · ' + (i + 1) + ' / ' + l.length : ''))); d.appendChild(s); b.appendChild(svg('epingle')); b.appendChild(d);
      b.addEventListener('click', () => { M.rangs.set(cid, i + 1); dessinerEpingles(z, cid); allerA(cid, l[i]); }); z.appendChild(b);
    }
    function repondre(m) {
      M.reponses.set(m.conversation_id, m); majSaisie(m.conversation_id);
      const ta = document.querySelector('.msg-saisie textarea'); if (ta) ta.focus();
    }
    async function allerA(cid, m) {
      const fil = M.fils.get(cid), infos = document.querySelector('.msg-infos'); if (!fil) return;
      if (infos && getComputedStyle(infos).position === 'absolute') { M.infos = false; dessiner(); }
      const la = () => fil.items.some(x => x.id === m.id);
      if (!la()) {
        Y.toast(t('Recherche du message…'), 1500);
        for (let i = 0; i < 10 && !la(); i++) {
          const p = fil.items.find(x => !x._local); if (p && p.cree_le <= m.cree_le) break;
          let q = M.sb.from('messages').select(COLS).eq('conversation_id', cid).gte('cree_le', m.cree_le).order('cree_le', { ascending: false }).limit(300); if (p) q = q.lt('cree_le', p.cree_le);
          const { data, error } = await q; if (error) { Y.toast(erreur(error)); return; } if (!(data || []).length) break; data.forEach(x => integrer(fil, x));
        }
        await completerCites(cid); await chargerFil(cid, true);
        if (!estVue() || M.ouverte !== cid) return; dessinerFil();
      }
      const b = document.querySelector('.msg-b[data-id="' + m.id + '"]'), f = b && b.closest('.msg-flux'); if (!b) { Y.toast(t('Message indisponible')); return; }
      const k = b.getBoundingClientRect(), z = f.getBoundingClientRect(); f.scrollTop += k.top - z.top - Math.max(12, (z.height - k.height) / 2);
      f.querySelectorAll('.vise').forEach(x => x.classList.remove('vise')); void b.offsetWidth; b.classList.add('vise'); setTimeout(() => b.classList.remove('vise'), 2200);
    }
    const PLAT = { 'œ': 'oe', 'æ': 'ae', '’': "'", 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه' };
    const plat = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655\u0640]/g, '').replace(/[œæ’ٱىة]/g, k => PLAT[k]);
    function extrait(texte, mots) {
      let p = '', i = 0; const ou = [], l = []; for (const ch of texte) { const k = plat(ch); for (let j = 0; j < k.length; j++) ou.push([i, i + ch.length]); p += k; i += ch.length; }
      mots.forEach(m => { for (let d = p.indexOf(m); d >= 0; d = p.indexOf(m, d + m.length)) l.push([ou[d][0], ou[d + m.length - 1][1]]); });
      l.sort((a, b) => a[0] - b[0]); const s = el('span', 'msg-trouve-txt'); s.dir = 'auto'; let c = l.length && l[0][0] > 50 ? l[0][0] - 30 : 0; const fin = Math.min(texte.length, c + 180);
      if (c) s.appendChild(document.createTextNode('…'));
      l.forEach(([a, b]) => { if (b <= c || a >= fin) return; const d = Math.max(a, c); s.appendChild(document.createTextNode(texte.slice(c, d))); s.appendChild(el('mark', null, texte.slice(d, b))); c = b; });
      s.appendChild(document.createTextNode(texte.slice(c, Math.max(c, fin)) + (fin < texte.length ? '…' : ''))); return s;
    }
    function chercher(cid) {
      if (!M.cherche || M.cherche.cid !== cid) M.cherche = { cid, q: '', res: null, fin: true, haut: 0 };
      const e = M.cherche, d = el('dialog', 'msg-dialogue msg-cherche'), h = el('header'), ch = el('input'), x = bouton('msg-btn-ic', t('Fermer'), 'x'), dit = el('p', 'msg-aide'), ul = el('ul'); let tour = 0, mi = null;
      d.setAttribute('aria-label', t('Rechercher dans la conversation')); ch.type = 'search'; ch.maxLength = 80; ch.autocomplete = 'off'; ch.dir = 'auto'; ch.placeholder = t('Rechercher dans la conversation'); ch.setAttribute('aria-label', ch.placeholder); ch.value = e.q; dit.setAttribute('role', 'status');
      x.addEventListener('click', () => d.close()); [svg('loupe'), ch, x].forEach(n => h.appendChild(n)); [h, dit, ul].forEach(n => d.appendChild(n));
      const montrer = () => {
        const mots = plat(e.q).split(/\s+/).filter(Boolean); ul.textContent = ''; dit.textContent = e.res && !e.res.length ? t('Aucun message trouvé.') : ''; dit.hidden = !dit.textContent;
        (e.res || []).forEach(m => {
          const li = el('li'), b = el('button', 'msg-trouve'), te = el('span', 'msg-trouve-tete'), n = el('b', null, auteurDe(m)); b.type = 'button'; n.dir = 'auto'; te.appendChild(n); te.appendChild(el('time', null, libelleJour(m.cree_le) + ' ' + heure(m.cree_le))); b.appendChild(te);
          b.appendChild(extrait([GENRES[m.type] && GENRES[m.type][0], m.contenu, m.fichier].filter(Boolean).join(' ').replace(/\s+/g, ' '), mots)); b.addEventListener('click', () => { d.close(); allerA(cid, m); }); li.appendChild(b); ul.appendChild(li);
        });
        if (!e.fin) { const li = el('li'), b = el('button', 'msg-plus', t('Afficher plus')); b.type = 'button'; b.addEventListener('click', () => { b.disabled = true; lancer(true); }); li.appendChild(b); ul.appendChild(li); }
      };
      async function lancer(suite) {
        const moi = ++tour, q = ch.value.trim(); if (!suite) { e.q = q; if (q.length < 2) { e.res = null; e.fin = true; montrer(); return; } dit.hidden = false; dit.textContent = t('Recherche…'); }
        const { data, error } = await M.sb.rpc('rechercher_messages', { p_conversation: cid, p_texte: e.q, p_avant: suite ? e.res[e.res.length - 1].cree_le : null }).then(y => y, y => ({ error: y }));
        if (moi !== tour) return; if (error) { dit.hidden = false; dit.textContent = erreur(error); return; }
        const l = (data || []).map(m => Object.assign(m, { conversation_id: cid })); e.res = suite ? e.res.concat(l) : l; e.fin = l.length < 30; montrer(); if (!suite) d.scrollTop = 0;
      }
      ch.addEventListener('input', () => { clearTimeout(mi); mi = setTimeout(() => lancer(), 300); }); ch.addEventListener('keydown', y => { if (y.key === 'Enter') { y.preventDefault(); clearTimeout(mi); lancer(); } });
      d.addEventListener('scroll', () => { e.haut = d.scrollTop; }, { passive: true }); d.addEventListener('close', () => { clearTimeout(mi); tour++; d.remove(); });
      montrer(); document.body.appendChild(d); d.showModal(); if (e.res) d.scrollTop = e.haut; ch.focus(); ch.select();
    }
    const transferable = m => citable(m) && (GENRES[m.type] ? !!(m.message_pieces || []).length && !expiree(m) : !!m.contenu);
    async function copierPieces(m) {
      const l = m.message_pieces || [], u = l.length ? await urlsSignees(l.map(p => p.chemin)) : [];
      return Promise.all(l.map(async (p, i) => {
        const r = u[i] ? await fetch(u[i]) : null; if (!r || !r.ok) throw new Error('YA:indisponible'); const b = await r.blob();
        return { genre: m.type, etat: 'pret', blob: new Blob([b], { type: p.mime }), mime: p.mime, ext: p.chemin.split('.').pop(), taille: b.size, largeur: p.largeur, hauteur: p.hauteur, duree: p.duree, onde: p.onde || '', nom: p.nom, vignette: p.vignette };
      }));
    }
    function transferer(m) {
      const d = el('dialog', 'msg-dialogue msg-cherche msg-transfert'), h = el('header'), ch = el('input'), x = bouton('msg-btn-ic', t('Fermer'), 'x'), dit = el('p', 'msg-aide'), ul = el('ul'), etats = new Map(); let copie = null, file = Promise.resolve();
      d.setAttribute('aria-label', t('Transférer')); ch.type = 'search'; ch.maxLength = 60; ch.autocomplete = 'off'; ch.dir = 'auto'; ch.placeholder = t('Transférer à…'); ch.setAttribute('aria-label', t('Rechercher une conversation')); dit.setAttribute('role', 'status');
      x.addEventListener('click', () => d.close()); [svg('transferer'), ch, x].forEach(n => h.appendChild(n)); [h, dit, ul].forEach(n => d.appendChild(n));
      const cibles = (M.liste || []).filter(c => c.id !== m.conversation_id && !(c.type === 'direct' && (c.bloque || c.autre_inactif)));
      const lignes = cibles.map(c => {
        const li = el('li'), q = el('span', 'msg-transfert-qui'), n = el('b', null, nomConv(c)), er = el('small'), b = el('button', 'btn btn--ghost btn--sm', t('Envoyer')); n.dir = 'auto'; b.type = 'button'; b.setAttribute('aria-label', t('Envoyer') + ' : ' + nomConv(c)); er.setAttribute('role', 'alert'); er.hidden = true;
        q.appendChild(n); q.appendChild(er); li.appendChild(avatar(nomConv(c), c.autre_photo, c.type === 'groupe')); li.appendChild(q); li.appendChild(b); b.addEventListener('click', () => partir(c, b, er)); ul.appendChild(li); return { c, li };
      });
      const filtrer = () => { const q = plat(ch.value.trim()); let n = 0; lignes.forEach(l => { l.li.hidden = !plat(nomConv(l.c)).includes(q); if (!l.li.hidden) n++; }); dit.textContent = n ? '' : t('Aucune conversation trouvée.'); dit.hidden = !!n; };
      function partir(c, b, er) {
        b.disabled = true; er.hidden = true; b.textContent = t('Envoi…');
        file = file.then(async () => {
          let n = etats.get(c.id), mi = null;
          try {
            while (M.envoiImages) await new Promise(ok => setTimeout(ok, 300));
            const ps = await (copie || (copie = copierPieces(m).catch(e => { copie = null; throw e; })));
            if (!n) etats.set(c.id, n = { id: uuid(), conversation_id: c.id, auteur_id: M.moi, type: m.type, contenu: m.contenu || '', transfere: true, _cid: c.id });
            Object.assign(n, { cree_le: new Date().toISOString(), _local: true, _etat: 'envoi', _erreur: null, _progression: 0 }); if (ps.length) n._pieces = ps;
            mi = setInterval(() => { if (n._progression) b.textContent = n._progression + ' %'; }, 400);
            await transmettre(n); if (n._etat === 'echec') throw Object.assign(new Error(), { dit: n._erreur });
            delete n._pieces; b.textContent = t('Envoyé'); b.classList.add('fait'); if (!d.isConnected) Y.toast(t('Message transféré.'));
          } catch (e) { const s = e.dit || erreur(e); b.disabled = false; b.textContent = t('Réessayer'); er.textContent = s; er.hidden = false; if (!d.isConnected) Y.toast(t('Message non transféré.') + ' ' + s, 6000); }
          clearInterval(mi); if (estVue() && M.ouverte) majSaisie(M.ouverte);
        });
      }
      ch.addEventListener('input', filtrer); d.addEventListener('close', () => { d.remove(); file.then(() => { const deja = [...etats.values()].filter(n => n._etat === 'echec').flatMap(n => (n._chemins || []).filter((k, i) => n._envoyees && n._envoyees[i])); if (deja.length) M.sb.storage.from(BUCKET).remove(deja).then(() => {}, () => {}); }); });
      filtrer(); document.body.appendChild(d); d.showModal(); if (matchMedia('(pointer: fine)').matches) ch.focus(); else x.focus();
    }
    async function resynchroniser() {
      if (!M.sb || !M.moi) return;
      const ef = M.fils.size ? await M.sb.from('effacements').select('conversation_id,le,cachee') : {};
      (ef.data || []).forEach(effacementRecu);
      planifierListe();
      for (const [cid, fil] of M.fils) {
        const dernier = [...fil.items].reverse().find(m => !m._local);
        if (!dernier) continue;
        const { data } = await M.sb.from('messages').select(COLS)
          .eq('conversation_id', cid).gt('cree_le', dernier.cree_le).order('cree_le', { ascending: true }).limit(100);
        (data || []).forEach(m => integrer(fil, m)); await completerCites(cid);
      }
      if (estVue() && M.ouverte) { await chargerFil(M.ouverte); dessinerFil(false); if (page()) marquerLu(M.ouverte); }
    }

    async function recu(p) {
      const m = p.new; if (!m || !m.id || !m.conversation_id) return;
      if (seances && seances.info(m)) seances.actualiser();
      const fil = M.fils.get(m.conversation_id);
      if (fil && fil.charge) {
        let n = Object.assign({}, m, { message_pieces: m.supprime_le ? [] : undefined });
        if ((['image', 'audio', 'video', 'fichier'].includes(m.type) || m.contenu == null) && !m.supprime_le) { const { data } = await M.sb.from('messages').select(COLS).eq('id', m.id).maybeSingle(); n = data || m; }
        if (p.eventType === 'INSERT' || fil.items.some(x => x.id === m.id)) integrer(fil, n);
        if (fil.cites && fil.cites.has(m.id)) fil.cites.set(m.id, Object.assign({}, fil.cites.get(m.id), n));
        noterEpingle(n); if (n.reponse_a) await completerCites(m.conversation_id);
        if (m.type === 'systeme') M.membres.delete(m.conversation_id);
      }
      const visible = estVue() && M.ouverte === m.conversation_id && page();
      if (visible) { if (m.type === 'systeme') await chargerFil(m.conversation_id); dessinerFil(true); if (m.auteur_id !== M.moi) marquerLu(m.conversation_id); }
      if (p.eventType === 'INSERT' && m.auteur_id && m.auteur_id !== M.moi && !visible) accuserReception();
      if (p.eventType === 'INSERT' && m.auteur_id && m.auteur_id !== M.moi) { sonner(); if (!visible && !lueEnFenetre(m.conversation_id)) notifier(m); }
      planifierListe();
    }
    function effacementRecu(e) {
      if (!e || !e.conversation_id || !e.le) return;
      const cid = e.conversation_id, fil = M.fils.get(cid), limite = Date.parse(e.le), c = conv(cid);
      const avant = fil ? fil.items.length : 0;
      if (fil) fil.items = fil.items.filter(m => m._local || Date.parse(m.cree_le) > limite);
      if (fil && fil.items.length !== avant && estVue() && M.ouverte === cid) {
        if (e.cachee && c && c.type === 'direct' && !fil.items.length) { M.infos = false; location.hash = 'messages'; } else dessinerFil();
      }
      planifierListe();
    }
    const reactions = m => (m.message_reactions || []).filter(x => x.emoji);
    function poserReaction(m, uid, emoji) {
      m.message_reactions = (m.message_reactions || []).filter(x => x.user_id !== uid);
      if (emoji) m.message_reactions.push({ user_id: uid, emoji });
    }
    function redessinerBulle(m) {
      const b = document.querySelector('.msg-b[data-id="' + m.id + '"]'); if (!b) return;
      const flux = b.closest('.msg-flux'), bas = flux && flux.scrollHeight - flux.scrollTop - flux.clientHeight < 80;
      const avant = b.querySelector('.msg-reacs'); if (avant) avant.remove();
      const n = pastilleReactions(m); if (n) b.insertBefore(n, b.querySelector('.msg-b-pied'));
      b.classList.toggle('avec-reac', !!n);
      if (bas) flux.scrollTop = flux.scrollHeight;
    }
    function reactionRecue(r) {
      if (!r || !r.message_id || !r.user_id) return;
      const fil = M.fils.get(r.conversation_id), m = fil && fil.items.find(x => x.id === r.message_id);
      if (!m) return;
      poserReaction(m, r.user_id, EMOJIS.includes(r.emoji) ? r.emoji : null);
      if (estVue() && M.ouverte === r.conversation_id) redessinerBulle(m);
      if (r.emoji && r.user_id !== M.moi && m.auteur_id === M.moi && !(estVue() && M.ouverte === r.conversation_id)) Y.toast(membreNom(r.conversation_id, r.user_id) + ' : ' + r.emoji);
    }
    async function reagir(m, emoji) {
      if (m._reac || m._local || m.supprime_le) return;
      const avant = (reactions(m).find(x => x.user_id === M.moi) || {}).emoji || null;
      const suite = avant === emoji ? null : emoji;
      m._reac = true;
      poserReaction(m, M.moi, suite); redessinerBulle(m);
      const { error } = await M.sb.rpc('reagir_message', { p_message: m.id, p_emoji: suite }).then(x => x, e => ({ error: e }));
      m._reac = false;
      if (error) { poserReaction(m, M.moi, avant); redessinerBulle(m); Y.toast(erreur(error)); }
    }
    function pastilleReactions(m) {
      const l = reactions(m); if (!l.length || m.supprime_le) return null;
      const compte = new Map(); l.forEach(x => compte.set(x.emoji, (compte.get(x.emoji) || 0) + 1));
      const b = el('button', 'msg-reacs' + (l.some(x => x.user_id === M.moi) ? ' mienne' : '')); b.type = 'button';
      [...compte.entries()].sort((a, z) => z[1] - a[1]).slice(0, 4).forEach(([e]) => b.appendChild(el('span', 'msg-emoji', e)));
      if (l.length > 1) b.appendChild(el('b', null, String(l.length)));
      b.setAttribute('aria-label', t('Voir les réactions') + ' (' + l.length + ')');
      b.addEventListener('click', ev => { ev.stopPropagation(); detailReactions(m, b); });
      return b;
    }
    function detailReactions(m, ancre) {
      fermerMenu();
      const menu = el('div', 'msg-menu msg-menu--reacs'); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', t('Réactions'));
      reactions(m).forEach(x => {
        const mien = x.user_id === M.moi, li = el(mien ? 'button' : 'div', 'msg-reac-ligne');
        li.appendChild(el('span', 'msg-emoji', x.emoji));
        const n = el('span', null, mien ? t('Vous') : membreNom(m.conversation_id, x.user_id)); n.dir = 'auto'; li.appendChild(n);
        if (mien) { li.type = 'button'; li.appendChild(el('em', null, t('Retirer'))); li.addEventListener('click', () => { fermerMenu(); reagir(m, x.emoji); }); }
        menu.appendChild(li);
      });
      ouvrirMenu(menu, ancre.parentNode);
    }
    function barreReactions(m) {
      const mien = (reactions(m).find(x => x.user_id === M.moi) || {}).emoji;
      const barre = el('div', 'msg-reac-barre'); barre.setAttribute('role', 'group'); barre.setAttribute('aria-label', t('Réagir'));
      const ajouter = e => {
        const b = el('button', 'msg-emoji' + (mien === e ? ' on' : ''), e); b.type = 'button';
        b.setAttribute('aria-label', t('Réagir') + ' ' + e); b.setAttribute('aria-pressed', String(mien === e));
        b.addEventListener('click', () => { fermerMenu(); reagir(m, e); });
        barre.appendChild(b);
      };
      RAPIDES.forEach(ajouter);
      const plus = bouton('msg-reac-plus', t('Plus de réactions'), 'plus');
      plus.addEventListener('click', ev => { ev.stopPropagation(); plus.remove(); barre.classList.add('tout'); EMOJIS.slice(RAPIDES.length).forEach(ajouter); barre.children[RAPIDES.length].focus(); barre.parentNode.scrollIntoView({ block: 'nearest' }); });
      barre.appendChild(plus);
      return barre;
    }
    function ecouterGestes(corps, ancre, m, moi) {
      let minuterie = null, x0 = 0, y0 = 0, long = false, dernier = 0, simple = null;
      const stop = () => { clearTimeout(minuterie); minuterie = null; };
      corps.addEventListener('pointerdown', e => {
        long = false; if (e.pointerType === 'mouse') return;
        x0 = e.clientX; y0 = e.clientY; stop();
        minuterie = setTimeout(() => { long = true; if (navigator.vibrate) { try { navigator.vibrate(15); } catch (x) {} } menuMessage(ancre, m, moi); }, 420);
      });
      corps.addEventListener('pointermove', e => { if (minuterie && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => corps.addEventListener(n, stop));
      corps.addEventListener('contextmenu', e => { if (long || (window.matchMedia && matchMedia('(pointer: coarse)').matches)) e.preventDefault(); });
      corps.addEventListener('click', e => {
        if (long) { long = false; e.preventDefault(); e.stopPropagation(); return; }
        if (e.target.closest('a, button, textarea, [role="slider"]')) return;
        const d = Date.now();
        if (d - dernier < 350) { dernier = 0; const s = window.getSelection && window.getSelection(); if (s) s.removeAllRanges(); clearTimeout(simple); reagir(m, EMOJIS.includes(pref('rapide', '❤️')) ? pref('rapide', '❤️') : '❤️'); }
        else { dernier = d; simple = setTimeout(() => corps.parentNode && corps.parentNode.classList.toggle('voir'), 360); }
      }, true);
    }
    function notifier(m) {
      if (FENETRE) return;
      const c = conv(m.conversation_id);
      const se = seances && seances.info(m); if (se && document.visibilityState === 'visible') { Y.toast(seances.texte(se), 7000); return; }
      const qui = c ? (c.type === 'groupe' && se ? c.titre : c.type === 'groupe' ? membreNom(m.conversation_id, m.auteur_id) + ' · ' + c.titre : c.autre_nom) : t('Nouveau message');
      const ap = infoAppel(m), ru = infoReunion(m), corps = ru ? texteReunion(ru) : se ? seances.texte(se) : ap ? texteAppel(ap) : m.type === 'audio' ? '🎤 ' + t('Message vocal') : m.type === 'video' ? '🎬 ' + (m.contenu || t('Vidéo')) : m.type === 'fichier' ? '📄 ' + (m.contenu || t('Document PDF')) : m.type === 'image' ? (m.contenu || t('Image')) : String(m.contenu || '').slice(0, 120);
      if (document.visibilityState === 'visible') { Y.toast(t(ru ? 'Réunion vidéo' : 'Nouveau message') + ' — ' + (qui || ''), ru ? 6000 : undefined); return; }
      if (store.get('ya-msg-notif', false) && 'Notification' in window && Notification.permission === 'granted') {
        try { const n = new Notification(qui || 'Yousfi Academy', { body: corps, tag: 'ya-' + m.conversation_id, icon: 'assets/icons/academy-icon-192.png' }); n.onclick = () => { window.focus(); location.hash = 'messages-' + m.conversation_id; n.close(); }; } catch (e) {}
      }
    }
    let minuterieLu = null;
    function marquerLu(cid) {
      const c = conv(cid);
      if (c && c.non_lus) { c.non_lus = 0; majBadge(); if (estVue()) dessinerListe(); }
      clearTimeout(minuterieLu);
      minuterieLu = setTimeout(() => { if (M.sb) M.sb.rpc('marquer_lu', { p_conversation: cid }).then(() => {}, () => {}); }, 300);
    }

    async function urlsSignees(chemins) {
      const maintenant = Date.now();
      const manquants = chemins.filter(c => { const u = M.urls.get(c); return !u || u.expire - maintenant < 30000; });
      if (manquants.length) {
        const { data } = await M.sb.storage.from(BUCKET).createSignedUrls(manquants, 300);
        (data || []).forEach((r, i) => { if (r && r.signedUrl) M.urls.set(manquants[i], { url: r.signedUrl, expire: maintenant + 290000 }); });
      }
      return chemins.map(c => (M.urls.get(c) || {}).url || '');
    }

    function liensDans(texte) {
      const frag = document.createDocumentFragment();
      const re = /\bhttps?:\/\/[^\s<>"'`]+/gi;
      let i = 0, m;
      while ((m = re.exec(texte))) {
        let brut = m[0];
        const fin = brut.match(/[.,;:!?)\]}»”’]+$/);
        if (fin) brut = brut.slice(0, -fin[0].length);
        let u = null;
        try { u = new URL(brut); } catch (e) {}
        if (!u || !/^https?:$/.test(u.protocol)) continue;
        if (m.index > i) frag.appendChild(document.createTextNode(texte.slice(i, m.index)));
        const a = el('a', 'msg-lien', brut);
        a.href = u.href; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow ugc'; a.title = u.hostname;
        a.addEventListener('click', ev => {
          if (u.origin === location.origin || !store.get('ya-msg-confirmer-liens', true)) return;
          if (!window.confirm(t('Vous allez quitter Yousfi Academy pour ouvrir :') + '\n' + u.hostname)) ev.preventDefault();
        });
        frag.appendChild(a);
        i = m.index + brut.length;
      }
      if (i < texte.length) frag.appendChild(document.createTextNode(texte.slice(i)));
      return frag;
    }

    const pont = window.YAAndroid && typeof window.YAAndroid.bulleActive === 'function' ? window.YAAndroid : null;
    const bulleActive = () => { try { return !!pont && !!pont.bulleActive(); } catch (e) { return false; } };
    window.__yaBulle = ok => {
      store.set('ya-msg-bulle-vue', true);
      if (ok && bulleVoulue) { const c = bulleVoulue; bulleVoulue = null; if (mettreEnBulle(c)) { Y.toast(t('Bulle prête : quittez l’app pour la voir.'), 4000); return; } }
      bulleVoulue = null;
      Y.toast(t(ok ? 'Bulle activée : elle apparaît quand vous quittez l’app.' : 'Bulle non activée : autorisez l’affichage par-dessus les autres applis.'), 5000);
      const cb = document.querySelector('[data-bulle-option]'); if (cb) cb.checked = !!ok;
      const inv = document.querySelector('.msg-invite'); if (inv) inv.remove();
    };
    const mettreEnBulle = c => { try { return !!pont && !!pont.ouvrirBulle && pont.ouvrirBulle(c.id, nomConv(c) || '', (c.type === 'direct' && c.autre_photo) || ''); } catch (e) { return false; } };
    let bulleVoulue = null;
    function bulleApp(c) {
      if (mettreEnBulle(c)) { Y.toast(t('Bulle prête : quittez l’app pour la voir.'), 4000); return; }
      bulleVoulue = c; pont.activerBulle(true);
    }

    const FEN = [], FEN_MAX = 6, largeEcran = window.matchMedia('(min-width: 961px)'), grand = () => !FLOTTANT && !pont && largeEcran.matches;
    let dock = null, retourPage = 'accueil';
    const garderFenetres = () => store.set('ya-msg-fenetres', FEN.map(f => f.cid));
    const dockVisible = () => grand() && !!M.moi && !/^#messages(-|$)/.test(location.hash);
    const lueEnFenetre = cid => !!document.querySelector('.msg-reu-chat[data-cid="' + cid + '"]') || dockVisible() && FEN.some(f => f.cid === cid && !f.reduite);
    const noterPage = () => { if (location.hash && !/^#messages(-|$)/.test(location.hash)) retourPage = location.hash.slice(1); };
    noterPage();
    if (!FLOTTANT) window.__yaRelais = { ajouter: f => RELAIS.add(f), retirer: f => RELAIS.delete(f), partie: cid => fermerFenetre(cid) };
    function ouvrirFenetre(c) {
      if (!FEN.some(f => f.cid === c.id)) FEN.push({ cid: c.id, reduite: true, noeud: null, cadre: null });
      while (FEN.length > FEN_MAX) fermerFenetre(FEN[0].cid);
      if (/^#messages/.test(location.hash)) location.hash = retourPage;
      deplier(c.id);
    }
    function deplier(cid) {
      const f = FEN.find(x => x.cid === cid); if (!f) return;
      f.reduite = false; f.vue = Date.now();
      const places = Math.max(1, Math.min(3, Math.floor((window.innerWidth - 90) / 340)));
      const autres = FEN.filter(x => !x.reduite && x !== f).sort((a, b) => a.vue - b.vue);
      while (autres.length > places - 1) autres.shift().reduite = true;
      garderFenetres(); majFenetres();
    }
    function fermerFenetre(cid) {
      const i = FEN.findIndex(f => f.cid === cid); if (i < 0) return;
      const f = FEN.splice(i, 1)[0]; if (f.noeud) f.noeud.remove(); if (f.rond) f.rond.remove();
      garderFenetres(); majFenetres();
    }
    const reduire = f => { f.reduite = true; majFenetres(); if (f.rond) f.rond.focus(); };
    function construireFenetre(f) {
      f.noeud = el('section', 'msg-fen');
      const tete = el('header', 'msg-fen-tete');
      f.titre = el('button', 'msg-fen-nom'); f.titre.type = 'button'; f.titre.addEventListener('click', () => reduire(f)); tete.appendChild(f.titre);
      const agr = bouton('msg-btn-ic', t('Ouvrir en grand'), 'bulle'); agr.addEventListener('click', () => { location.hash = 'messages-' + f.cid; }); tete.appendChild(agr);
      const red = bouton('msg-btn-ic', t('Réduire'), 'reduire'); red.addEventListener('click', () => reduire(f)); tete.appendChild(red);
      const fer = bouton('msg-btn-ic', t('Fermer'), 'x'); fer.addEventListener('click', () => fermerFenetre(f.cid)); tete.appendChild(fer);
      f.cadre = el('iframe'); f.cadre.addEventListener('load', () => majFenetres()); f.cadre.src = location.pathname + '?bulle=1&fenetre=1#messages-' + f.cid;
      f.noeud.appendChild(tete); f.noeud.appendChild(f.cadre); dock.firstChild.appendChild(f.noeud);
    }
    function majFenetres() {
      if (FLOTTANT) return;
      if (!M.moi) FEN.length = 0;
      if (!FEN.length) { if (dock) { dock.remove(); dock = null; } return; }
      if (!dock) {
        dock = el('aside', 'msg-dock'); dock.setAttribute('aria-label', t('Discussions ouvertes')); dock.setAttribute('data-no-i18n', '');
        dock.appendChild(el('div', 'msg-dock-fenetres')); dock.appendChild(el('div', 'msg-dock-ronds')); document.body.appendChild(dock);
      }
      const montre = dockVisible(); dock.hidden = !montre;
      FEN.forEach(f => {
        const c = conv(f.cid), nom = c ? nomConv(c) : t('Conversation'), photo = (c && c.autre_photo) || '', groupe = !!c && c.type === 'groupe', n = c ? c.non_lus : 0;
        if (!f.reduite && !f.noeud) construireFenetre(f);
        if (!f.rond) { f.rond = el('button', 'msg-dock-rond'); f.rond.type = 'button'; f.rond.addEventListener('click', () => deplier(f.cid)); dock.lastChild.appendChild(f.rond); }
        const signe = [nom, photo, n].join('|');
        if (f.signe !== signe) {
          f.signe = signe; f.rond.textContent = ''; f.rond.appendChild(avatar(nom, photo, groupe));
          if (n) f.rond.appendChild(el('em', 'msg-nl', n > 99 ? '99+' : String(n)));
          f.rond.setAttribute('aria-label', nom + (n ? ', ' + n + ' ' + t(n > 1 ? 'non lus' : 'non lu') : '')); f.rond.title = nom;
        }
        if (f.titre && f.nomPose !== nom + photo) {
          f.nomPose = nom + photo; f.titre.textContent = ''; f.titre.appendChild(avatar(nom, photo, groupe));
          const s = el('span', null, nom); s.dir = 'auto'; f.titre.appendChild(s); f.noeud.setAttribute('aria-label', nom); f.cadre.title = nom;
        }
        f.rond.hidden = !f.reduite; if (f.noeud) f.noeud.hidden = f.reduite;
        if (f.cadre && f.cadre.contentWindow) {
          const w = f.cadre.contentWindow, cachee = f.reduite || !montre;
          try { const avant = w.__yaCachee; w.__yaCachee = cachee; if (avant && !cachee && w.__yaMontrer) w.__yaMontrer(); } catch (e) {}
        }
      });
    }
    function rouvrirFenetres() {
      if (!grand() || FEN.length) return;
      const l = store.get('ya-msg-fenetres', []);
      (Array.isArray(l) ? l : []).filter(x => typeof x === 'string' && UUID.test(x) && conv(x)).slice(0, FEN_MAX).forEach(cid => FEN.push({ cid, reduite: true, noeud: null, cadre: null }));
      majFenetres();
    }
    if (!FLOTTANT) { window.addEventListener('hashchange', () => { noterPage(); majFenetres(); }); largeEcran.addEventListener('change', () => majFenetres()); }
    if (FENETRE) window.addEventListener('hashchange', () => { if (location.hash !== '#messages-' + FENETRE_CID) window.parent.__yaRelais.partie(FENETRE_CID); });

    function inviteBulle() {
      if (pont && !FLOTTANT && pont.veillePermise && pont.instantActif() && !pont.veillePermise() && (bulleActive() || store.get('ya-msg-bulle-vue', false)) && !store.get('ya-msg-veille-vue', false)) {
        const box = el('div', 'msg-invite'); box.appendChild(svg('msg'));
        box.appendChild(el('b', null, t('Recevez vos messages même écran éteint')));
        const act = el('div', 'msg-invite-act'), non = el('button', 'btn btn--ghost btn--sm', t('Plus tard')), oui = el('button', 'btn btn--primary btn--sm', t('Autoriser'));
        [non, oui].forEach(b => { b.type = 'button'; b.addEventListener('click', () => { store.set('ya-msg-veille-vue', true); box.remove(); }); act.appendChild(b); });
        oui.addEventListener('click', () => pont.demanderVeille());
        box.appendChild(act); return box;
      }
      if (!pont || FLOTTANT || bulleActive() || store.get('ya-msg-bulle-vue', false)) return null;
      const box = el('div', 'msg-invite');
      box.appendChild(svg('msg'));
      box.appendChild(el('b', null, t('Gardez vos messages en bulle, même app fermée')));
      const act = el('div', 'msg-invite-act');
      const non = el('button', 'btn btn--ghost btn--sm', t('Plus tard')); non.type = 'button';
      non.addEventListener('click', () => { store.set('ya-msg-bulle-vue', true); box.remove(); });
      const oui = el('button', 'btn btn--primary btn--sm', t('Activer la bulle')); oui.type = 'button';
      oui.addEventListener('click', () => pont.activerBulle(true));
      act.appendChild(non); act.appendChild(oui); box.appendChild(act);
      return box;
    }

    const estVue = () => /^#messages(-|$)/.test(location.hash) && !!document.querySelector('.msg-app');
    const racine = () => document.querySelector('.msg-app');

    Y.view('messages', () => `<div class="msg-page"><section class="msg-app" data-vue="liste" aria-label="${T('Messages')}"></section></div>`, {
      nav: 'messages', title: 'Messages',
      mount: (main, id) => { monter(id); }
    });

    async function monter(id) {
      await chargerCss();
      if (!M.demarre) await demarrer();
      if (id && id.startsWith('u-') && UUID.test(id.slice(2))) {
        if (!M.moi) { dessiner(); return; }
        try { const { data, error } = await M.sb.rpc('conversation_directe', { p_autre: id.slice(2) }); if (error) throw error; history.replaceState(history.state, '', '#messages-' + data); id = data; }
        catch (e) {
          const uid = id.slice(2); history.replaceState(history.state, '', '#messages'); id = null;
          if (String((e && e.message) || '').includes('YA:invitation')) { const { data: x } = await M.sb.from('classement').select('nom,photo').eq('user_id', uid).maybeSingle(); setTimeout(() => inviterMembre({ id: uid, nom: (x && x.nom) || t('Étudiant'), photo: x && x.photo }), 300); }
          else Y.toast(erreur(e));
        }
      }
      M.ouverte = id && UUID.test(id) ? id : null;
      M.infos = false;
      const placeAvant = M.ouverte && !(conv(M.ouverte) || {}).non_lus ? M.places.get(M.ouverte) : 0;
      dessiner();
      if (!M.moi) return;
      if (!M.liste) await rafraichirListe();
      if (M.ouverte) {
        const fil = M.fils.get(M.ouverte);
        if (!fil || !fil.charge) { await chargerFil(M.ouverte); }
        if (estVue() && M.ouverte === id) {
          dessinerFil(true);
          if (placeAvant > 80) { const f = document.querySelector('.msg-flux'); if (f) f.scrollTop = f.scrollHeight - f.clientHeight - placeAvant; }
          if (page()) marquerLu(M.ouverte);
        }
        if (!conv(M.ouverte)) await rafraichirListe();
        if (FLOTTANT && !FENETRE && conv(id) && M.ouverte === id) mettreEnBulle(conv(id));
      }
    }

    function dessiner() {
      const app = racine(); if (!app) return;
      app.textContent = '';
      if (!M.moi) {
        const b = el('div', 'msg-porte');
        b.appendChild(svg('msg'));
        b.appendChild(el('h1', null, t('Messages')));
        b.appendChild(el('p', null, M.demarre ? t('Connectez-vous pour accéder à vos messages.') : t('Chargement…')));
        if (M.demarre) { const a = el('a', 'btn btn--primary', t('Se connecter')); a.href = '#tableau'; b.appendChild(a); }
        app.appendChild(b); app.dataset.vue = 'porte';
        return;
      }
      app.dataset.vue = M.ouverte || M.groupe ? 'fil' : 'liste';
      document.documentElement.classList.toggle('msg-fil-ouvert', app.dataset.vue === 'fil');
      app.classList.toggle('msg-app--infos', !!(M.infos && M.ouverte));
      const cote = el('aside', 'msg-cote'); cote.setAttribute('aria-label', t('Conversations'));
      const tete = el('div', 'msg-cote-tete');
      tete.appendChild(el('h1', null, t('Messages')));
      const bg = bouton('msg-btn-ic', t('Nouveau groupe'), 'groupe');
      bg.addEventListener('click', () => { M.groupe = { titre: '', membres: [] }; M.ouverte = null; if (location.hash !== '#messages') history.replaceState(history.state, '', '#messages'); dessiner(); });
      tete.appendChild(bg);
      cote.appendChild(tete);
      cote.appendChild(el('p', 'msg-etat', '')).setAttribute('role', 'status');
      const invite = inviteBulle(); if (invite) cote.appendChild(invite);
      const lab = el('label', 'msg-recherche');
      lab.appendChild(el('span', 'msg-sr', t('Rechercher un membre')));
      const champ = el('input'); champ.type = 'search'; champ.placeholder = t('Rechercher un membre…'); champ.autocomplete = 'off'; champ.maxLength = 60; champ.value = M.recherche;
      lab.appendChild(champ); cote.appendChild(lab);
      const res = el('ul', 'msg-resultats'); res.hidden = true; cote.appendChild(res);
      brancherRecherche(champ, res, u => (u.lien === 'contact' ? ouvrirDirecte(u.id) : u.lien === 'aucun' ? inviterMembre(u) : invitations()));
      const ul = el('ul', 'msg-liste'); cote.appendChild(ul);
      const bp = bouton('msg-prefs-btn', '', 'reglages', t('Préférences de la messagerie'));
      bp.addEventListener('click', () => preferences(null));
      cote.appendChild(bp);
      app.appendChild(cote);
      const fil = el('section', 'msg-fil'); fil.setAttribute('aria-label', t('Conversation'));
      app.appendChild(fil);
      if (M.infos && M.ouverte) app.appendChild(el('aside', 'msg-infos'));
      dessinerListe(); etatConnexion();
      if (M.groupe) dessinerCreationGroupe(); else dessinerFil(true);
    }

    function etatConnexion() {
      const p = document.querySelector('.msg-etat'); if (!p) return;
      const txt = M.etatRt === 'reco' ? t('Connexion perdue. Reconnexion…') : M.etatRt === 'hors' ? t('Mode hors ligne : les nouveaux messages arriveront au retour du réseau.') : '';
      p.textContent = txt; p.hidden = !txt;
    }
    function etatListe(txt) { const ul = document.querySelector('.msg-liste'); if (!ul) return; ul.textContent = ''; ul.appendChild(el('li', 'msg-liste-info', txt)); }

    function dessinerListe() {
      const ul = document.querySelector('.msg-liste'); if (!ul) return;
      ul.textContent = '';
      if (!M.liste) { for (let i = 0; i < 5; i++) ul.appendChild(el('li', 'msg-squelette')); return; }
      if ((M.invits || []).length) {
        const n = M.invits.filter(i => i.recue).length, li = el('li'), b = el('button', 'msg-inv-entree' + (n ? ' neuf' : '')); b.type = 'button';
        b.appendChild(svg('inviter')); b.appendChild(el('span', null, t('Invitations'))); if (n) b.appendChild(el('em', 'msg-nl', String(n))); b.addEventListener('click', invitations); li.appendChild(b); ul.appendChild(li);
      }
      if (!M.liste.length) {
        const li = el('li', 'msg-vide');
        li.appendChild(svg('msg'));
        li.appendChild(el('b', null, t('Aucune conversation pour le moment')));
        li.appendChild(el('span', null, t('Recherchez un membre par son nom et envoyez-lui une invitation. Vous pourrez discuter dès qu’il l’aura acceptée.')));
        ul.appendChild(li); return;
      }
      M.liste.forEach(c => {
        const li = el('li');
        const a = el('a', 'msg-item' + (c.id === M.ouverte ? ' on' : '') + (c.non_lus ? ' non-lu' : ''));
        a.href = '#messages-' + c.id;
        if (c.id === M.ouverte) a.setAttribute('aria-current', 'true');
        a.appendChild(avatar(c.type === 'groupe' ? c.titre : c.autre_nom, c.autre_photo, c.type === 'groupe'));
        const corps = el('span', 'msg-item-corps');
        const l1 = el('span', 'msg-item-l1');
        const nom = el('b', null, nomConv(c)); nom.dir = 'auto'; l1.appendChild(nom);
        l1.appendChild(el('time', null, quand(c.dernier_le)));
        const l2 = el('span', 'msg-item-l2');
        const ap = el('span', null, reunionDe(c.id) ? '🎥 ' + t('Réunion en cours') : apercu(c)); ap.dir = 'auto'; if (reunionDe(c.id)) ap.className = 'msg-reu-encours'; l2.appendChild(ap);
        if (c.non_lus) { const n = el('em', 'msg-nl', c.non_lus > 99 ? '99+' : String(c.non_lus)); n.setAttribute('aria-label', c.non_lus + ' ' + t(c.non_lus > 1 ? 'non lus' : 'non lu')); l2.appendChild(n); }
        corps.appendChild(l1); corps.appendChild(l2); a.appendChild(corps);
        a.addEventListener('contextmenu', e => { e.preventDefault(); supprimerConversation(c); });
        li.appendChild(a); ul.appendChild(li);
      });
    }

    function inviterMembre(u) {
      const d = el('dialog', 'msg-dialogue'), f = el('form');
      f.appendChild(el('h2', null, t('Inviter à discuter')));
      const q = el('div', 'msg-inv-qui'); q.appendChild(avatar(u.nom, u.photo)); const n = el('b', null, u.nom); n.dir = 'auto'; q.appendChild(n); f.appendChild(q);
      const l = el('label', 'msg-champ'); l.appendChild(el('span', null, t('Message (facultatif)')));
      const ta = el('textarea'); ta.maxLength = 200; ta.rows = 3; ta.dir = 'auto'; ta.placeholder = t('Ex. Bonjour, on révise la RDM ensemble ?'); l.appendChild(ta); f.appendChild(l);
      const err = el('p', 'msg-erreur'); err.setAttribute('role', 'alert'); f.appendChild(err);
      const act = el('div', 'msg-dialogue-act'), an = el('button', 'btn btn--ghost', t('Annuler')), ok = el('button', 'btn btn--primary', t('Envoyer l’invitation'));
      an.type = 'button'; an.addEventListener('click', () => d.close()); ok.type = 'submit'; act.appendChild(an); act.appendChild(ok); f.appendChild(act);
      f.addEventListener('submit', async e => {
        e.preventDefault(); ok.disabled = true;
        const { data, error } = await M.sb.rpc('inviter', { p_autre: u.id, p_message: ta.value });
        ok.disabled = false; if (error) { err.textContent = erreur(error); return; }
        d.close(); if (data === 'contact') ouvrirDirecte(u.id); else { Y.toast(t('Invitation envoyée. Vous pourrez discuter dès qu’elle sera acceptée.'), 5000); planifierListe(); }
      });
      d.appendChild(f); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); ta.focus();
    }
    function invitations() {
      const d = el('dialog', 'msg-dialogue msg-invs'); d.setAttribute('aria-label', t('Invitations'));
      const tete = el('header', 'msg-prefs-tete'); tete.appendChild(el('h2', null, t('Invitations')));
      const x = bouton('msg-btn-ic', t('Fermer'), 'x'); x.addEventListener('click', () => d.close()); tete.appendChild(x); d.appendChild(tete);
      const corps = el('div', 'msg-prefs-corps'); d.appendChild(corps);
      const dessinerInv = () => {
        corps.textContent = ''; const recues = (M.invits || []).filter(i => i.recue), envoyees = (M.invits || []).filter(i => !i.recue);
        const partie = (titre, liste, vide, actions) => {
          corps.appendChild(el('h3', null, t(titre))); if (!liste.length) { corps.appendChild(el('p', 'msg-aide', t(vide))); return; }
          const ul = el('ul', 'msg-inv-liste');
          liste.forEach(i => {
            const li = el('li'); li.appendChild(avatar(i.nom, i.photo));
            const z = el('div', 'msg-inv-txt'), n = el('b', null, i.nom); n.dir = 'auto'; z.appendChild(n); if (i.message) { const p = el('p', null, i.message); p.dir = 'auto'; z.appendChild(p); } li.appendChild(z);
            const a = el('div', 'msg-inv-act'); actions(i).forEach(([nom, cls, agir]) => { const b = el('button', 'btn btn--sm ' + cls, t(nom)); b.type = 'button'; b.addEventListener('click', async () => { a.querySelectorAll('button').forEach(k => { k.disabled = true; }); try { await agir(); } catch (e) { Y.toast(erreur(e)); } await rafraichirListe(); if (d.open) dessinerInv(); }); a.appendChild(b); }); li.appendChild(a); ul.appendChild(li);
          });
          corps.appendChild(ul);
        };
        const rpc = async (f, args) => { const { data, error } = await M.sb.rpc(f, args); if (error) throw error; return data; };
        partie('Reçues', recues, 'Aucune invitation reçue.', i => [
          ['Refuser', 'btn--ghost', () => rpc('repondre_invitation', { p_invitation: i.id, p_accepter: false })],
          ['Accepter', 'btn--primary', async () => { const c = await rpc('repondre_invitation', { p_invitation: i.id, p_accepter: true }); await rafraichirListe(); d.close(); location.hash = 'messages-' + c; }]]);
        partie('Envoyées', envoyees, 'Aucune invitation en attente.', i => [['Annuler', 'btn--ghost', () => rpc('annuler_invitation', { p_autre: i.autre_id })]]);
      };
      dessinerInv(); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove());
      document.body.appendChild(d); d.showModal();
    }
    const LIENS = { aucun: 'Inviter', attente: 'En attente', recue: 'Vous a invité' };
    function brancherRecherche(champ, res, choisir, exclure, contacts) {
      let minuterie = null, jeton = 0;
      const vider = () => { res.textContent = ''; res.hidden = true; };
      champ.addEventListener('input', () => {
        clearTimeout(minuterie);
        const q = champ.value.trim();
        if (res.classList.contains('msg-resultats')) M.recherche = champ.value;
        if (q.length < 2) { vider(); return; }
        minuterie = setTimeout(async () => {
          const n = ++jeton;
          const { data, error } = await M.sb.rpc('chercher_membres_lien', { p_q: q, p_contacts: !!contacts });
          if (n !== jeton) return;
          res.textContent = ''; res.hidden = false;
          const liste = (data || []).filter(u => !exclure || !exclure().includes(u.id));
          if (error || !liste.length) { res.appendChild(el('li', 'msg-liste-info', error ? erreur(error) : t(contacts ? 'Aucun contact trouvé. Invitez d’abord cette personne.' : 'Aucun membre trouvé.'))); return; }
          liste.forEach(u => {
            const li = el('li'); const b = el('button', 'msg-res'); b.type = 'button';
            b.appendChild(avatar(u.nom, u.photo));
            const s = el('span', null, u.nom); s.dir = 'auto'; b.appendChild(s);
            if (LIENS[u.lien]) b.appendChild(el('em', 'msg-res-lien' + (u.lien === 'aucun' ? ' agir' : ''), t(LIENS[u.lien])));
            b.addEventListener('click', () => { champ.value = ''; if (res.classList.contains('msg-resultats')) M.recherche = ''; vider(); choisir(u); });
            li.appendChild(b); res.appendChild(li);
          });
        }, 300);
      });
      champ.addEventListener('keydown', e => { if (e.key === 'Escape') { champ.value = ''; vider(); } });
    }
    async function ouvrirDirecte(uid) {
      try {
        const { data, error } = await M.sb.rpc('conversation_directe', { p_autre: uid });
        if (error) throw error;
        await rafraichirListe();
        location.hash = 'messages-' + data;
      } catch (e) { Y.toast(erreur(e)); }
    }

    function reglages() {
      const box = el('div', 'msg-reglages');
      if (pont && !FLOTTANT) {
        const lb = el('label', 'msg-option');
        const cbb = el('input'); cbb.type = 'checkbox'; cbb.checked = bulleActive(); cbb.dataset.bulleOption = '';
        cbb.addEventListener('change', () => pont.activerBulle(cbb.checked));
        lb.appendChild(cbb); lb.appendChild(el('span', null, t('Bulle de messagerie, même quand l’app est fermée')));
        box.appendChild(lb);
      }
      if (pont && !FLOTTANT && pont.instantActif) {
        const li = el('label', 'msg-option'), ci = el('input'); ci.type = 'checkbox'; ci.checked = pont.instantActif();
        ci.addEventListener('change', () => { pont.activerInstant(ci.checked); if (ci.checked && !pont.veillePermise()) pont.demanderVeille(); });
        li.appendChild(ci); li.appendChild(el('span', null, t('Notifications instantanées, même écran éteint'))); box.appendChild(li);
      }
      if ('Notification' in window) {
        const lab = el('label', 'msg-option');
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = store.get('ya-msg-notif', false) && Notification.permission === 'granted';
        cb.addEventListener('change', async () => {
          if (cb.checked && Notification.permission !== 'granted') {
            const r = await Notification.requestPermission().catch(() => 'denied');
            if (r !== 'granted') { cb.checked = false; Y.toast(t('Notifications refusées par le navigateur.')); return; }
          }
          store.set('ya-msg-notif', cb.checked);
        });
        lab.appendChild(cb); lab.appendChild(el('span', null, t('Me notifier quand l’onglet est en arrière-plan')));
        box.appendChild(lab);
      }
      const lab2 = el('label', 'msg-option');
      const cb2 = el('input'); cb2.type = 'checkbox'; cb2.checked = store.get('ya-msg-confirmer-liens', true);
      cb2.addEventListener('change', () => store.set('ya-msg-confirmer-liens', cb2.checked));
      lab2.appendChild(cb2); lab2.appendChild(el('span', null, t('Confirmer avant d’ouvrir un lien externe')));
      box.appendChild(lab2);
      const lab3 = el('label', 'msg-option');
      const cb3 = el('input'); cb3.type = 'checkbox'; cb3.disabled = true;
      const lab4 = el('label', 'msg-option'), cb4 = el('input'); cb4.type = 'checkbox'; cb4.disabled = true;
      M.sb.from('profils').select('messagerie_cachee,lecture_cachee').eq('id', M.moi).maybeSingle().then(({ data }) => { if (data) { cb3.checked = !data.messagerie_cachee; cb3.disabled = false; cb4.checked = !data.lecture_cachee; cb4.disabled = false; } });
      cb4.addEventListener('change', async () => {
        cb4.disabled = true; const { error } = await M.sb.from('profils').update({ lecture_cachee: !cb4.checked }).eq('id', M.moi); cb4.disabled = false;
        if (error) { cb4.checked = !cb4.checked; Y.toast(erreur(error)); return; }
        M.accuses = new Map(); if (M.ouverte) { await chargerFil(M.ouverte); dessinerFil(); }
      });
      cb3.addEventListener('change', async () => {
        cb3.disabled = true;
        const { error } = await M.sb.from('profils').update({ messagerie_cachee: !cb3.checked }).eq('id', M.moi);
        cb3.disabled = false;
        if (error) { cb3.checked = !cb3.checked; Y.toast(erreur(error)); } else Y.toast(t(cb3.checked ? 'Les membres peuvent vous trouver.' : 'Vous n’apparaissez plus dans la recherche.'));
      });
      lab3.appendChild(cb3); lab3.appendChild(el('span', null, t('Apparaître dans la recherche des membres')));
      box.appendChild(lab3);
      lab4.appendChild(cb4); lab4.appendChild(el('span', null, t('Montrer « Vu » (désactivé : vous ne voyez plus non plus ceux des autres)'))); box.appendChild(lab4);
      const bb = el('button', 'msg-lien-btn', t('Comptes bloqués')); bb.type = 'button';
      const ulb = el('ul', 'msg-bloques'); ulb.hidden = true;
      bb.addEventListener('click', async () => {
        ulb.hidden = !ulb.hidden; if (ulb.hidden) return;
        ulb.textContent = '';
        const { data } = await M.sb.rpc('mes_blocages');
        if (!data || !data.length) { ulb.appendChild(el('li', 'msg-liste-info', t('Aucun compte bloqué.'))); return; }
        data.forEach(u => {
          const li = el('li'); const s = el('span', null, u.nom); s.dir = 'auto'; li.appendChild(s);
          const d = el('button', 'btn btn--ghost btn--sm', t('Débloquer')); d.type = 'button';
          d.addEventListener('click', async () => { const { error } = await M.sb.from('blocages').delete().eq('bloqueur_id', M.moi).eq('bloque_id', u.id); if (error) Y.toast(erreur(error)); else { li.remove(); planifierListe(); } });
          li.appendChild(d); ulb.appendChild(li);
        });
      });
      box.appendChild(bb); box.appendChild(ulb);
      return box;
    }

    async function choisirPhotoFond(parent, err) {
      const i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.hidden = true; parent.appendChild(i);
      const f = await new Promise(ok => { i.addEventListener('change', () => ok(i.files[0] || null)); i.addEventListener('cancel', () => ok(null)); i.click(); });
      i.remove(); err.textContent = '';
      if (!f || /svg/i.test(f.type)) return false;
      try {
        const p = await compresser(f);
        const im = await createImageBitmap(p.blob), k = Math.min(1, 1080 / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); im.close(); URL.revokeObjectURL(p.apercu);
        let u = '';
        for (const q of [0.7, 0.5, 0.35]) { u = cv.toDataURL('image/webp', q); if (!u.startsWith('data:image/webp')) u = cv.toDataURL('image/jpeg', q); if (u.length < 300000) break; }
        if (u.length > 700000) throw new Error('lourd');
        store.set('ya-msg-fond', u);
        if (photoFond() !== u) throw new Error('place');
        return true;
      } catch (e) { err.textContent = t('Impossible d’utiliser cette photo. Essayez-en une autre.'); return false; }
    }
    function preferences(cid) {
      const c = cid && conv(cid);
      const d = el('dialog', 'msg-dialogue msg-prefs'); d.setAttribute('aria-label', t('Préférences de la messagerie'));
      const tete = el('header', 'msg-prefs-tete');
      tete.appendChild(el('h2', null, t(c ? 'Apparence de cette conversation' : 'Préférences de la messagerie')));
      const x = bouton('msg-btn-ic', t('Fermer'), 'x'); x.addEventListener('click', () => d.close()); tete.appendChild(x);
      d.appendChild(tete);
      const apv = el('div', 'msg-prefs-apercu'); apv.setAttribute('aria-hidden', 'true');
      [[false, 'Tu as fini le TD ?'], [true, 'Oui, je t’envoie le schéma !']].forEach(([moi, txt]) => { const b = el('div', 'msg-b' + (moi ? ' moi' : '')); const k = el('div', 'msg-b-corps'); k.appendChild(el('p', 'msg-texte', t(txt))); b.appendChild(k); apv.appendChild(b); });
      d.appendChild(apv);
      const corps = el('div', 'msg-prefs-corps'); d.appendChild(corps);
      const lire = k => (c ? apparence(k, cid) : (k === 'fond' || k === 'teinte' ? apparence(k, null) : pref(k, '')));
      const poser = (k, v) => {
        if (!c) ecrirePref(k, v);
        else { const tous = Object.assign({}, pref('conv', {})); tous[cid] = Object.assign({}, tous[cid], { [k]: v }); const cles = Object.keys(tous); if (cles.length > 60) delete tous[cles[0]]; ecrirePref('conv', tous); }
        habiller(apv, cid); rhabiller();
      };
      const titre = txt => corps.appendChild(el('h3', null, t(txt)));
      const choix = (nom, cls, liste, k, avant) => {
        const g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', t(nom));
        const maj = () => [...g.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (k === 'rapide' ? lire(k) || '❤️' : lire(k)))));
        liste.forEach(([v, l]) => {
          const b = el('button'); b.type = 'button'; b.dataset.v = v;
          if (k === 'fond' || k === 'teinte') {
            const p = el('span', 'msg-vignette'); p.dataset[k] = v || 'base'; if (v === 'photo' && photoFond()) p.style.backgroundImage = 'url("' + photoFond() + '")'; else if (v === 'photo') p.appendChild(svg('image'));
            b.appendChild(p);
          }
          b.appendChild(el('span', null, t(l)));
          b.addEventListener('click', async () => {
            if (avant && !(await avant(v, b))) return;
            poser(k, v); maj();
          });
          g.appendChild(b);
        });
        maj(); corps.appendChild(g);
      };
      const err = el('p', 'msg-erreur'); err.setAttribute('role', 'alert');
      titre('Fond de discussion');
      choix('Fond de discussion', 'msg-fonds', FONDS, 'fond', async (v, b) => {
        if (v !== 'photo' || (photoFond() && b.getAttribute('aria-pressed') !== 'true')) return true;
        if (!(await choisirPhotoFond(d, err))) return false;
        const p = b.querySelector('.msg-vignette'); p.textContent = ''; p.style.backgroundImage = 'url("' + photoFond() + '")';
        return true;
      });
      corps.appendChild(err);
      titre('Couleur de mes messages');
      choix('Couleur de mes messages', 'msg-teintes', COULEURS, 'teinte');
      const bascule = (txt, lireV, ecrireV) => {
        const l = el('label', 'msg-option'), i = el('input'); i.type = 'checkbox'; i.checked = lireV(); i.addEventListener('change', () => { ecrireV(i.checked); habiller(apv, cid); rhabiller(); });
        l.appendChild(i); l.appendChild(el('span', null, t(txt))); corps.appendChild(l);
      };
      if (c) {
        const b = el('button', 'btn btn--ghost btn--sm', t('Revenir à l’apparence générale')); b.type = 'button';
        b.addEventListener('click', () => { const tous = Object.assign({}, pref('conv', {})); delete tous[cid]; ecrirePref('conv', tous); rhabiller(); d.close(); });
        corps.appendChild(b);
      } else {
        titre('Taille du texte');
        choix('Taille du texte', 'msg-seg', TAILLES, 'taille');
        titre('Réaction du double appui');
        choix('Réaction du double appui', 'msg-seg msg-seg--emoji', RAPIDES.concat('🔥', '💯').map(e => [e, e]), 'rapide');
        titre('Messages');
        bascule('Affichage compact', () => !!pref('compact', false), v => ecrirePref('compact', v));
        bascule('Envoyer avec la touche Entrée', () => pref('entree', !matchMedia('(pointer: coarse)').matches), v => ecrirePref('entree', v));
        bascule('Son à la réception d’un message', () => !!pref('son', false), v => { ecrirePref('son', v); sonner(); });
        titre('Confidentialité et notifications');
        corps.appendChild(reglages());
        const z = el('button', 'btn btn--ghost btn--sm', t('Réinitialiser l’apparence')); z.type = 'button';
        z.addEventListener('click', () => { const p = lirePrefs(); ['fond', 'teinte', 'taille', 'compact', 'conv'].forEach(k => delete p[k]); store.set('ya-msg-prefs', p); store.set('ya-msg-fond', ''); rhabiller(); d.close(); Y.toast(t('Apparence réinitialisée.')); });
        corps.appendChild(z);
      }
      habiller(apv, cid);
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d); d.showModal();
    }

    function dessinerCreationGroupe() {
      const zone = document.querySelector('.msg-fil'); if (!zone) return;
      zone.textContent = '';
      const g = M.groupe;
      const tete = el('header', 'msg-fil-tete');
      const r = bouton('msg-btn-ic msg-retour', t('Retour'), 'retour');
      r.addEventListener('click', () => { M.groupe = null; dessiner(); });
      tete.appendChild(r); tete.appendChild(el('h2', null, t('Nouveau groupe')));
      zone.appendChild(tete);
      const f = el('form', 'msg-groupe');
      const l1 = el('label', 'msg-champ'); l1.appendChild(el('span', null, t('Nom du groupe')));
      const ti = el('input'); ti.required = true; ti.maxLength = 60; ti.value = g.titre; ti.placeholder = t('Ex. Révisions RDM — chapitre 3');
      ti.addEventListener('input', () => { g.titre = ti.value; });
      l1.appendChild(ti); f.appendChild(l1);
      const l2 = el('label', 'msg-champ'); l2.appendChild(el('span', null, t('Ajouter des membres')));
      const rc = el('input'); rc.type = 'search'; rc.autocomplete = 'off'; rc.placeholder = t('Rechercher un membre…');
      l2.appendChild(rc); f.appendChild(l2);
      const res = el('ul', 'msg-choix'); res.hidden = true; f.appendChild(res);
      const puces = el('ul', 'msg-puces'); f.appendChild(puces);
      const majPuces = () => {
        puces.textContent = '';
        g.membres.forEach(u => {
          const li = el('li'); const s = el('span', null, u.nom); s.dir = 'auto'; li.appendChild(s);
          const x = bouton('msg-puce-x', t('Retirer') + ' ' + u.nom, 'x');
          x.addEventListener('click', () => { g.membres = g.membres.filter(m => m.id !== u.id); majPuces(); });
          li.appendChild(x); puces.appendChild(li);
        });
        compteur.textContent = (g.membres.length + 1) + ' / 50 ' + t('membres');
      };
      const compteur = el('p', 'msg-aide');
      brancherRecherche(rc, res, u => { if (g.membres.length < 49 && !g.membres.some(m => m.id === u.id)) g.membres.push(u); majPuces(); }, () => g.membres.map(m => m.id), true);
      f.appendChild(compteur);
      const msg = el('p', 'msg-erreur'); msg.setAttribute('role', 'alert'); f.appendChild(msg);
      const ok = el('button', 'btn btn--primary', t('Créer le groupe')); ok.type = 'submit'; f.appendChild(ok);
      f.addEventListener('submit', async e => {
        e.preventDefault(); msg.textContent = '';
        if (!g.titre.trim()) { msg.textContent = t(ERREURS['YA:titre']); return; }
        if (!g.membres.length) { msg.textContent = t(ERREURS['YA:membres']); return; }
        ok.disabled = true;
        const { data, error } = await M.sb.rpc('creer_groupe', { p_titre: g.titre, p_membres: g.membres.map(m => m.id) });
        ok.disabled = false;
        if (error) { msg.textContent = erreur(error); return; }
        M.groupe = null;
        await rafraichirListe();
        location.hash = 'messages-' + data;
      });
      zone.appendChild(f);
      majPuces();
      ti.focus();
    }

    function dessinerFil(defiler) {
      const zone = document.querySelector('.msg-fil'); if (!zone || M.groupe) return;
      const cid = M.ouverte;
      const flux0 = zone.querySelector('.msg-flux');
      const basAvant = flux0 ? flux0.scrollHeight - flux0.scrollTop - flux0.clientHeight < 80 : true;
      const hautAvant = flux0 ? flux0.scrollHeight - flux0.scrollTop : 0;
      habiller(zone, cid);
      if (!cid) {
        zone.textContent = '';
        const v = el('div', 'msg-accueil');
        v.appendChild(svg('msg'));
        v.appendChild(el('h2', null, t('Vos conversations')));
        v.appendChild(el('p', null, t('Choisissez une conversation, ou recherchez un membre pour lui écrire.')));
        zone.appendChild(v);
        return;
      }
      const c = conv(cid);
      const fil = M.fils.get(cid);
      let tete = zone.querySelector('.msg-fil-tete');
      if (!tete || tete.dataset.cid !== cid) {
        zone.textContent = '';
        tete = el('header', 'msg-fil-tete'); tete.dataset.cid = cid;
        zone.appendChild(tete);
        zone.appendChild(el('div', 'msg-epingles'));
        const flux = el('div', 'msg-flux');
        flux.addEventListener('scroll', () => { if (flux.isConnected && flux.clientHeight && M.ouverte === cid) M.places.set(cid, flux.scrollHeight - flux.scrollTop - flux.clientHeight); }, { passive: true }); flux.setAttribute('role', 'log'); flux.setAttribute('aria-live', 'polite'); flux.tabIndex = 0;
        flux.setAttribute('aria-label', t('Messages'));
        glisserHeures(flux);
        zone.appendChild(flux);
        zone.appendChild(saisie(cid));
        brancherDepot(zone, cid);
      }
      tete.textContent = '';
      const r = bouton('msg-btn-ic msg-retour', t('Retour aux conversations'), 'retour');
      r.addEventListener('click', () => { location.hash = 'messages'; });
      tete.appendChild(r);
      tete.appendChild(avatar(c ? nomConv(c) : '', c && c.autre_photo, c && c.type === 'groupe'));
      const tt = el('div', 'msg-fil-titre');
      const h = el('h2', null, c ? nomConv(c) : t('Conversation')); h.dir = 'auto'; tt.appendChild(h);
      let sous = '';
      if (c && c.type === 'groupe') sous = c.membres + ' ' + t(c.membres > 1 ? 'membres' : 'membre');
      else if (c && c.bloque) sous = t('Échanges bloqués');
      else if (c && c.autre_inactif) sous = t('Compte indisponible');
      if (sous) tt.appendChild(el('span', null, sous));
      tete.appendChild(tt);
      if (c && c.type === 'direct' && !c.bloque && !c.autre_inactif && window.RTCPeerConnection) [['telephone', 'Appel vocal', false], ['video', 'Appel vidéo', true]].forEach(([ic, nom, v]) => {
        const b = bouton('msg-btn-ic msg-btn-appel', t(nom), ic); b.addEventListener('click', () => lancerAppel(c, v)); tete.appendChild(b);
      });
      if (c && c.type === 'groupe' && window.RTCPeerConnection) {
        const on = !!reunionDe(c.id), b = bouton(on ? 'msg-reu-rejoindre' : 'msg-btn-ic msg-btn-appel', t(on ? 'Rejoindre la réunion' : 'Démarrer une réunion vidéo'), 'video', on ? t('Rejoindre') : '');
        b.addEventListener('click', () => ouvrirReunion(c)); tete.appendChild(b);
      }
      if (c && c.type === 'groupe') { const bc = bouton('msg-btn-ic', t('Cours programmés'), 'calendrier'); bc.addEventListener('click', () => chargerSeances().then(x => x.dialogue(c)).catch(e => Y.toast(erreur(e)))); tete.appendChild(bc); }
      if (c) { const bl = bouton('msg-btn-ic msg-btn-cherche', t('Rechercher dans la conversation'), 'loupe'); bl.addEventListener('click', () => chercher(cid)); tete.appendChild(bl); }
      if (c && !FLOTTANT && ((pont && pont.ouvrirBulle) || grand())) {
        const bb = bouton('msg-btn-ic', t(grand() ? 'Ouvrir dans une fenêtre' : 'Ouvrir en bulle'), 'bulle');
        bb.addEventListener('click', () => { if (grand()) ouvrirFenetre(c); else bulleApp(c); }); tete.appendChild(bb);
      }
      const bi = bouton('msg-btn-ic', t('Informations sur la conversation'), 'infos');
      bi.setAttribute('aria-expanded', String(!!M.infos));
      bi.addEventListener('click', () => { M.infos = !M.infos; dessiner(); });
      tete.appendChild(bi);

      dessinerEpingles(zone.querySelector('.msg-epingles'), cid);
      const flux = zone.querySelector('.msg-flux');
      flux.textContent = '';
      if (!fil || (!fil.charge && !fil.erreur)) { for (let i = 0; i < 4; i++) flux.appendChild(el('div', 'msg-squelette msg-squelette--bulle' + (i % 2 ? ' moi' : ''))); }
      else if (fil.erreur && !fil.items.length) {
        const p = el('div', 'msg-flux-info'); p.appendChild(el('span', null, fil.erreur));
        const b = el('button', 'btn btn--ghost', t('Réessayer')); b.type = 'button';
        b.addEventListener('click', async () => { fil.erreur = null; dessinerFil(); await chargerFil(cid); dessinerFil(true); });
        p.appendChild(b); flux.appendChild(p);
      } else {
        if (!fil.fin) {
          const b = el('button', 'msg-plus', t('Afficher les messages précédents')); b.type = 'button';
          b.addEventListener('click', async () => { b.disabled = true; await chargerFil(cid, true); dessinerFil(false); });
          flux.appendChild(b);
        } else if (c) flux.appendChild(presentation(c));
        if (!fil.items.length) flux.appendChild(el('p', 'msg-flux-info', t('Écrivez le premier message.')));
        let avant = null, precedent = null;
        const aCharger = [], coupe = (a, b) => !a || !b || jourDe(a.cree_le) !== jourDe(b.cree_le) || new Date(b.cree_le) - new Date(a.cree_le) > 36e5;
        fil.items.forEach((m, i) => {
          if (coupe(avant, m)) { const s = el('div', 'msg-jour'); s.appendChild(el('span', null, libelleJour(m.cree_le) + ' ' + heure(m.cree_le))); flux.appendChild(s); precedent = null; }
          avant = m;
          const ru = infoReunion(m); if (ru) { flux.appendChild(noeudReunion(ru, m, c)); precedent = null; return; }
          const se = seances && seances.info(m); if (se) { flux.appendChild(seances.noeud(se, m, c)); precedent = null; return; }
          const ap = infoAppel(m); if (ap) { flux.appendChild(noeudAppel(ap, m, c)); precedent = null; return; }
          if (m.type === 'systeme') { flux.appendChild(el('p', 'msg-systeme', texteSysteme(m.contenu))); precedent = null; return; }
          const suite = precedent && precedent.auteur_id === m.auteur_id, suivant = fil.items[i + 1];
          const finSerie = !suivant || suivant.type === 'systeme' || suivant.type === 'appel' || suivant.auteur_id !== m.auteur_id || coupe(m, suivant);
          flux.appendChild(bulle(m, c, suite, aCharger, finSerie, !suivant));
          precedent = m;
        });
        if (aCharger.length) chargerImages(aCharger);
      }
      if (defiler || basAvant) {
        flux.scrollTop = flux.scrollHeight;
        if (!flux.clientHeight && window.ResizeObserver) { const ro = new ResizeObserver(() => { if (flux.clientHeight) { ro.disconnect(); flux.scrollTop = flux.scrollHeight; } }); ro.observe(flux); }
      }
      else flux.scrollTop = flux.scrollHeight - hautAvant;
      const infos = document.querySelector('.msg-infos');
      if (infos) dessinerInfos(infos, cid);
      majSaisie(cid);
    }

    const expiree = m => !m._local && !m._apercus && Date.now() - new Date(m.cree_le) > 6048e5;
    function noeudExpire(type) {
      const n = el('div', 'msg-expire'), [ic, txt] = { image: ['image', 'Photo expirée'], audio: ['micro', 'Vocal expiré'], video: ['video', 'Vidéo expirée'], fichier: ['pdf', 'PDF expiré'] }[type] || ['pdf', 'Fichier expiré'];
      n.appendChild(svg(ic)); n.appendChild(el('span', null, t(txt)));
      return n;
    }
    function presentation(c) {
      const b = el('div', 'msg-presentation'), groupe = c.type === 'groupe';
      b.appendChild(avatar(nomConv(c), c.autre_photo, groupe, 'profil'));
      const n = el('b', null, nomConv(c)); n.dir = 'auto'; b.appendChild(n);
      b.appendChild(el('span', null, groupe ? c.membres + ' ' + t(c.membres > 1 ? 'membres' : 'membre') : t('Membre de Yousfi Academy')));
      b.appendChild(el('span', null, t('Photos, vidéos, vocaux et PDF sont effacés après 7 jours.')));
      const i = el('button', 'msg-presentation-btn', t('Voir les informations')); i.type = 'button';
      i.addEventListener('click', () => { if (!M.infos) { M.infos = true; dessiner(); } });
      b.appendChild(i);
      return b;
    }
    function glisserHeures(flux) {
      let x0 = 0, y0 = 0, actif = false, suivi = null, tire = null, prise = null, recul = 0;
      const fin = ev => {
        if (tire) { const b = tire, f = M.fils.get(M.ouverte), m = f && f.items.find(x => x.id === b.dataset.id); tire = null; suivi = null; b.classList.add('lache'); b.style.setProperty('--tire', '0px'); setTimeout(() => { b.classList.remove('tire', 'lache'); const i = b.querySelector('.msg-tire'); if (i) i.remove(); }, 200); if (recul >= 52 && ev && ev.type === 'pointerup' && citable(m)) repondre(m); return; }
        suivi = null; if (!actif) return; actif = false; flux.classList.add('retour'); flux.style.setProperty('--glisse', '0px'); setTimeout(() => { if (!actif) flux.classList.remove('heures', 'retour'); }, 200); };
      flux.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || e.target.closest('[role="slider"], .msg-menu')) return; suivi = e.pointerId; x0 = e.clientX; y0 = e.clientY; prise = e.target.closest('.msg-b'); });
      flux.addEventListener('pointermove', e => {
        if (suivi !== e.pointerId) return;
        const sens = document.documentElement.dir === 'rtl' ? 1 : -1, d = (e.clientX - x0) * sens;
        if (!actif) {
          if (!tire && Math.abs(e.clientY - y0) > 12) { suivi = null; return; }
          if (tire || (d < -12 && prise)) {
            if (!tire) { const f = M.fils.get(M.ouverte); if (!citable(f && f.items.find(x => x.id === prise.dataset.id))) { suivi = null; return; } tire = prise; const i = el('span', 'msg-tire'); i.setAttribute('aria-hidden', 'true'); i.appendChild(svg('repondre')); tire.appendChild(i); tire.classList.add('tire'); }
            const avant = recul; recul = Math.min(72, Math.max(0, -d - 12)); if (recul >= 52 && avant < 52 && navigator.vibrate) { try { navigator.vibrate(12); } catch (x) {} }
            tire.classList.toggle('pret', recul >= 52); tire.style.setProperty('--tire', -sens * recul + 'px'); return;
          }
          if (d < 12) return;
          actif = true; flux.classList.remove('retour'); flux.classList.add('heures');
          const z = flux.getBoundingClientRect();
          flux.querySelectorAll('.msg-b').forEach(b => { const k = b.getBoundingClientRect(); b.style.setProperty('--bord', Math.round(sens < 0 ? z.right - k.right : k.left - z.left) + 'px'); });
        }
        flux.style.setProperty('--glisse', sens * Math.min(68, Math.max(0, d - 12)) + 'px');
      });
      ['pointerup', 'pointercancel'].forEach(n => flux.addEventListener(n, fin));
    }

    const VOCAUX = new Map(), VITESSES = [1, 1.5, 2], VOCAL_MAX = 180000;
    const lecteur = { audio: null, id: null, prep: false, duree: 0 };
    const mmss = ms => { const x = Math.max(0, Math.round(ms / 1000)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
    const vitesse = () => (VITESSES.includes(pref('vitesse', 1)) ? pref('vitesse', 1) : 1);
    function majVocal(id) {
      const n = id && document.querySelector('.msg-vocal[data-id="' + id + '"]'); if (!n) return;
      const ici = lecteur.id === id, a = lecteur.audio, joue = ici && a && !a.paused, duree = Number(n.dataset.duree) || 1;
      const pos = ici && a && !lecteur.prep ? Math.min(duree, a.currentTime * 1000) : 0, f = pos / duree;
      n.classList.toggle('charge', ici && lecteur.prep);
      const b = n.querySelector('.msg-vocal-lire');
      if (b.dataset.etat !== String(!!joue)) { b.dataset.etat = String(!!joue); b.textContent = ''; b.appendChild(svg(joue ? 'pause' : 'lire')); b.setAttribute('aria-label', t(joue ? 'Mettre en pause' : 'Écouter le vocal')); }
      const o = n.querySelector('.msg-onde'), k = o.children.length;
      [...o.children].forEach((x, i) => x.classList.toggle('lu', f > 0 && (i + .5) / k <= f));
      o.setAttribute('aria-valuenow', String(Math.round(pos / 1000))); o.setAttribute('aria-valuetext', mmss(pos) + ' / ' + mmss(duree));
      n.querySelector('.msg-vocal-duree').textContent = mmss(pos > 0 ? duree - pos : duree);
      const v = n.querySelector('.msg-vocal-vitesse'); v.hidden = !ici; v.textContent = String(vitesse()).replace('.', ',') + '×';
    }
    function arreterLecture() {
      const id = lecteur.id; lecteur.id = null; lecteur.prep = false;
      if (lecteur.audio) { lecteur.audio.pause(); lecteur.audio.removeAttribute('src'); lecteur.audio = null; }
      majVocal(id);
    }
    async function lireVocal(m, p, depart) {
      if (lecteur.id === m.id && lecteur.audio) {
        const a = lecteur.audio; if (lecteur.prep) return;
        if (depart != null) { a.currentTime = depart / 1000; majVocal(m.id); if (!a.paused) return; }
        if (a.paused) a.play().catch(() => {}); else a.pause();
        return;
      }
      arreterLecture(); if (M.rec) return;
      const a = new Audio(); lecteur.audio = a; lecteur.id = m.id; lecteur.prep = true; majVocal(m.id);
      const actif = () => lecteur.audio === a;
      try {
        let u = p.apercu || VOCAUX.get(p.chemin);
        if (!u) {
          const [lien] = await urlsSignees([p.chemin]); if (!lien) throw new Error('indisponible');
          const rep = await fetch(lien); if (!rep.ok) throw new Error('indisponible');
          u = URL.createObjectURL(new Blob([await rep.arrayBuffer()], { type: p.mime || 'audio/webm' }));
          if (VOCAUX.size > 30) { const [k, v] = VOCAUX.entries().next().value; URL.revokeObjectURL(v); VOCAUX.delete(k); }
          VOCAUX.set(p.chemin, u);
        }
        if (!actif()) return;
        await new Promise((ok, ko) => { a.addEventListener('loadedmetadata', ok, { once: true }); a.addEventListener('error', () => ko(new Error('lecture')), { once: true }); a.src = u; });
        if (a.duration === Infinity) await new Promise(ok => { const g = setTimeout(ok, 1500); a.addEventListener('durationchange', () => { clearTimeout(g); ok(); }, { once: true }); a.currentTime = 1e7; });
        if (!actif()) return;
        a.currentTime = (depart || 0) / 1000;
        a.playbackRate = vitesse(); lecteur.prep = false;
        ['play', 'pause', 'timeupdate', 'seeked'].forEach(n => a.addEventListener(n, () => { if (actif()) majVocal(m.id); }));
        a.addEventListener('ended', () => { if (actif()) arreterLecture(); });
        await a.play();
      } catch (e) {
        if (!actif()) return;
        arreterLecture(); Y.toast(t('Impossible de lire ce vocal sur cet appareil.'));
      }
    }
    function noeudVocal(m, p) {
      const n = el('div', 'msg-vocal'); n.dataset.id = m.id; n.dataset.duree = p.duree || 1000;
      const b = el('button', 'msg-vocal-lire'); b.type = 'button'; b.addEventListener('click', () => lireVocal(m, p)); n.appendChild(b);
      const o = el('div', 'msg-onde'); o.setAttribute('role', 'slider'); o.tabIndex = 0; o.setAttribute('aria-label', t('Position dans le vocal'));
      o.setAttribute('aria-valuemin', '0'); o.setAttribute('aria-valuemax', String(Math.round((p.duree || 1000) / 1000)));
      const onde = /^[0-9]{8,64}$/.test(p.onde || '') ? p.onde : '3452635417364524361543627351426354';
      [...onde].forEach(c => { const i = el('i'); i.style.height = (12 + Number(c) * 9.7) + '%'; o.appendChild(i); });
      o.addEventListener('click', e => { const z = o.getBoundingClientRect(); let f = (e.clientX - z.left) / z.width; f = Math.min(.98, Math.max(0, f)); lireVocal(m, p, f * p.duree); });
      o.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lireVocal(m, p); return; }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); if (lecteur.id !== m.id || lecteur.prep) return;
        lecteur.audio.currentTime = Math.min(p.duree / 1000 - .1, Math.max(0, lecteur.audio.currentTime + (e.key === 'ArrowRight' ? 3 : -3)));
      });
      n.appendChild(o);
      const v = el('button', 'msg-vocal-vitesse'); v.type = 'button'; v.hidden = true; v.setAttribute('aria-label', t('Vitesse de lecture'));
      v.addEventListener('click', () => { ecrirePref('vitesse', VITESSES[(VITESSES.indexOf(vitesse()) + 1) % VITESSES.length]); if (lecteur.audio) lecteur.audio.playbackRate = vitesse(); majVocal(m.id); });
      n.appendChild(el('span', 'msg-vocal-duree')); n.appendChild(v);
      return n;
    }

    const typeVocal = () => ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(x => MediaRecorder.isTypeSupported(x)) || '';
    async function demarrerVocal(cid) {
      if (M.rec || M.envoiImages || (moteur && moteur.enCours())) return;
      if (pont && typeof pont.microphone !== 'function') { Y.toast(t('Installez la dernière version de l’app pour envoyer des vocaux.'), 6000); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { Y.toast(t('Ce navigateur ne permet pas d’enregistrer des vocaux.')); return; }
      arreterLecture();
      const rec = { cid, etat: 'attente', niveaux: [], debut: 0, duree: 0 }; M.rec = rec;
      try { rec.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) {
        if (M.rec === rec) M.rec = null; barreVocal();
        Y.toast(t(e && e.name === 'NotFoundError' ? 'Aucun micro trouvé.' : 'Autorisez le micro pour envoyer un vocal.'), 5000); return;
      }
      if (M.rec !== rec) { rec.flux.getTracks().forEach(x => x.stop()); return; }
      try {
        const type = typeVocal(), morceaux = [];
        rec.mr = new MediaRecorder(rec.flux, Object.assign({ audioBitsPerSecond: 32000 }, type ? { mimeType: type } : {}));
        rec.mr.addEventListener('dataavailable', e => { if (e.data && e.data.size) morceaux.push(e.data); });
        rec.fini = new Promise(ok => rec.mr.addEventListener('stop', () => { const mime = (rec.mr.mimeType || type || 'audio/webm').split(';')[0]; rec.blob = new Blob(morceaux, { type: mime }); rec.mime = mime; ok(); }));
        rec.mr.addEventListener('error', () => { if (M.rec === rec) { annulerVocal(); Y.toast(t('L’enregistrement a échoué. Réessayez.')); } });
        try {
          rec.ctx = new (window.AudioContext || window.webkitAudioContext)();
          if (rec.ctx.state === 'suspended') rec.ctx.resume();
          rec.ana = rec.ctx.createAnalyser(); rec.ana.fftSize = 1024; rec.ctx.createMediaStreamSource(rec.flux).connect(rec.ana);
        } catch (e) { rec.ana = null; }
        rec.mr.start(1000); rec.debut = Date.now(); rec.etat = 'enregistre';
      } catch (e) { annulerVocal(); Y.toast(t('L’enregistrement a échoué. Réessayez.')); return; }
      const tampon = rec.ana ? new Uint8Array(rec.ana.fftSize) : null;
      rec.tic = setInterval(() => {
        let v = 0;
        if (tampon) { rec.ana.getByteTimeDomainData(tampon); let q = 0; for (const x of tampon) q += (x - 128) * (x - 128); v = Math.sqrt(q / tampon.length) / 128; }
        rec.niveaux.push(v);
        const d = Date.now() - rec.debut, h = document.querySelector('.msg-rec-temps'), z = document.querySelector('.msg-rec-onde');
        if (h) h.textContent = mmss(d);
        if (z) { const i = el('i'); i.style.height = Math.min(100, 12 + v * 420) + '%'; z.appendChild(i); while (z.children.length > 60) z.firstChild.remove(); }
        if (d >= VOCAL_MAX) { stopperVocal(rec); Y.toast(t('3 minutes au maximum par vocal.')); }
      }, 100);
      barreVocal();
    }
    function stopperVocal(rec) {
      if (rec.etat !== 'enregistre') return;
      rec.etat = 'arrete'; rec.duree = Math.min(VOCAL_MAX, Date.now() - rec.debut); clearInterval(rec.tic);
      try { rec.mr.stop(); } catch (e) {}
      rec.flux.getTracks().forEach(x => x.stop());
      if (rec.ctx) rec.ctx.close().catch(() => {});
    }
    function annulerVocal() {
      const rec = M.rec; if (!rec) return;
      M.rec = null; if (rec.etat === 'enregistre') stopperVocal(rec); else if (rec.flux) rec.flux.getTracks().forEach(x => x.stop());
      barreVocal();
    }
    async function envoyerVocal() {
      const rec = M.rec; if (!rec || rec.etat === 'attente' || rec.part) return;
      rec.part = true; stopperVocal(rec);
      await Promise.race([rec.fini, new Promise(ok => setTimeout(ok, 4000))]);
      if (M.rec !== rec) return;
      M.rec = null; barreVocal();
      const ext = { 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/webm': 'webm' }[rec.mime];
      if (rec.duree < 700 || !rec.blob || !rec.blob.size) { Y.toast(t('Vocal trop court : parlez un peu plus longtemps.')); return; }
      if (!ext || rec.blob.size > 3145728) { Y.toast(t(ERREURS['YA:vocal'])); return; }
      const N = Math.min(40, Math.max(8, rec.niveaux.length)), pas = rec.niveaux.length / N, blocs = [];
      for (let i = 0; i < N; i++) blocs.push(Math.max(0, ...rec.niveaux.slice(Math.floor(i * pas), Math.max(Math.floor(i * pas) + 1, Math.floor((i + 1) * pas)))));
      const haut = Math.max(.02, ...blocs), onde = blocs.map(v => Math.min(9, Math.round(v / haut * 9))).join('');
      const piece = { blob: rec.blob, mime: rec.mime, ext, duree: rec.duree, onde, apercu: URL.createObjectURL(rec.blob) };
      const m = { id: uuid(), conversation_id: rec.cid, auteur_id: M.moi, type: 'audio', contenu: '', cree_le: new Date().toISOString(), _local: true, _etat: 'envoi', _cid: rec.cid, reponse_a: prendreReponse(rec.cid), _pieces: [piece], _apercus: [piece] };
      const fil = M.fils.get(rec.cid) || { items: [], fin: true, charge: true };
      M.fils.set(rec.cid, fil); fil.items.push(m);
      dessinerFil(true);
      await transmettre(m);
    }
    function barreVocal() {
      const f = document.querySelector('.msg-saisie'); if (!f) return;
      const avant = f.querySelector('.msg-rec'); if (avant) avant.remove();
      const rec = M.rec && M.rec.etat !== 'attente' && M.rec.cid === M.ouverte ? M.rec : null;
      f.classList.toggle('enregistre', !!rec);
      if (!rec) { majSaisie(M.ouverte); return; }
      const b = el('div', 'msg-rec'); b.setAttribute('role', 'group'); b.setAttribute('aria-label', t('Enregistrement du vocal'));
      const x = bouton('msg-btn-ic', t('Supprimer le vocal'), 'corbeille'); x.addEventListener('click', annulerVocal);
      const corps = el('div', 'msg-rec-corps'); corps.appendChild(el('span', 'msg-rec-point')); corps.appendChild(el('span', 'msg-rec-temps', mmss(Date.now() - rec.debut)));
      const o = el('div', 'msg-rec-onde'); o.setAttribute('aria-hidden', 'true'); corps.appendChild(o);
      const e = bouton('msg-envoyer', t('Envoyer le vocal'), 'envoyer'); e.addEventListener('click', envoyerVocal);
      b.appendChild(x); b.appendChild(corps); b.appendChild(e); f.appendChild(b);
      b.addEventListener('keydown', ev => { if (ev.key === 'Escape') annulerVocal(); });
      e.focus({ preventScroll: true });
    }

    function bulle(m, c, suite, aCharger, finSerie, dernier) {
      const moi = m.auteur_id === M.moi;
      const b = el('div', 'msg-b' + (moi ? ' moi' : '') + (suite ? ' suite' : '') + (m.supprime_le ? ' supprime' : '') + (m._etat === 'echec' ? ' echec' : ''));
      b.dataset.id = m.id;
      if (!moi && c && c.type === 'groupe' && !suite) { const n = el('span', 'msg-b-nom', membreNom(m.conversation_id, m.auteur_id)); n.dir = 'auto'; b.appendChild(n); }
      if (m.reponse_a && !m.supprime_le) {
        const o = citation(m.conversation_id, m.reponse_a), k = el('button', 'msg-cite'), tx = el('span', null, resume(o)); k.type = 'button'; tx.dir = 'auto'; b.classList.add('repond');
        if (o) { const n = el('b', null, auteurDe(o)); n.dir = 'auto'; k.appendChild(n); } k.appendChild(tx); if (citable(o)) k.addEventListener('click', () => allerA(m.conversation_id, o)); else k.disabled = true; b.appendChild(k);
      }
      if (m.transfere && !m.supprime_le) { const k = el('span', 'msg-transfere'); k.appendChild(svg('transferer')); k.appendChild(el('span', null, t('Transféré'))); b.appendChild(k); }
      const corps = el('div', 'msg-b-corps');
      if (m.supprime_le) corps.appendChild(el('em', null, t('Message supprimé')));
      else {
        const pieces = m._apercus || m.message_pieces || [];
        if (['image', 'audio', 'video', 'fichier'].includes(m.type) && expiree(m)) corps.appendChild(noeudExpire(m.type));
        else if (m.type === 'audio') { corps.classList.add('vocal'); if (pieces[0]) corps.appendChild(noeudVocal(m, pieces[0])); else corps.appendChild(el('em', null, t('Message vocal'))); }
        else if (m.type === 'video') { if (!m.contenu) corps.classList.add('media'); if (pieces[0]) corps.appendChild(noeudVideo(pieces[0])); else corps.appendChild(el('em', null, t('Vidéo'))); }
        else if (m.type === 'fichier') { corps.classList.add('fichier'); if (pieces[0]) corps.appendChild(noeudPdf(pieces[0])); else corps.appendChild(el('em', null, t('Document PDF'))); }
        else if (pieces.length) {
          if (!m.contenu) corps.classList.add('media');
          const g = el('div', 'msg-images n' + Math.min(pieces.length, 4));
          pieces.forEach((p, i) => {
            const bt = el('button', 'msg-img'); bt.type = 'button';
            bt.setAttribute('aria-label', t('Agrandir l’image') + ' ' + (i + 1));
            const im = el('img'); im.alt = t('Image envoyée par') + ' ' + (moi ? t('vous') : membreNom(m.conversation_id, m.auteur_id));
            if (p.largeur && p.hauteur) {
              im.width = p.largeur; im.height = p.hauteur;
              if (pieces.length === 1) { bt.style.aspectRatio = p.largeur + ' / ' + p.hauteur; bt.style.setProperty('--r', (p.largeur / p.hauteur).toFixed(4)); }
            }
            if (p.apercu) im.src = p.apercu; else { im.dataset.chemin = p.chemin; aCharger.push(im); }
            bt.appendChild(im);
            bt.addEventListener('click', () => visionneuse(pieces, i, im.alt));
            g.appendChild(bt);
          });
          corps.appendChild(g);
        }
        if (m._progression != null && m._etat === 'envoi') { const pr = el('progress', 'msg-prog'); pr.max = 100; pr.value = m._progression; pr.setAttribute('aria-label', t('Envoi du fichier')); corps.appendChild(pr); }
        if (m.contenu) { const p = el('p', 'msg-texte'); p.dir = 'auto'; p.appendChild(liensDans(m.contenu)); corps.appendChild(p); const k = carteLien(m.contenu); if (k) { corps.classList.add('avec-carte'); corps.appendChild(k); } }
      }
      if (!moi && finSerie) { const mb = (M.membres.get(m.conversation_id) || new Map()).get(m.auteur_id); corps.appendChild(avatar(membreNom(m.conversation_id, m.auteur_id), mb && mb.photo, false, 'mini')); }
      b.appendChild(corps);
      const vo = corps.querySelector('.msg-vocal'); if (vo) setTimeout(() => majVocal(m.id), 0);
      const reacs = pastilleReactions(m); if (reacs) { b.appendChild(reacs); b.classList.add('avec-reac'); }
      const pied = el('div', 'msg-b-pied');
      const tm = el('time', null, heure(m.cree_le)); tm.dateTime = m.cree_le; pied.appendChild(tm);
      if (m.modifie_le && !m.supprime_le) pied.appendChild(el('span', null, t('modifié')));
      if (m._etat === 'envoi') pied.appendChild(el('span', 'msg-statut', t('Envoi…')));
      else if (m._etat === 'echec') {
        pied.appendChild(el('span', 'msg-statut ko', m._erreur || t('Échec de l’envoi')));
        const re = el('button', 'msg-lien-btn', t('Réessayer')); re.type = 'button'; re.addEventListener('click', () => renvoyer(m)); pied.appendChild(re);
        const an = el('button', 'msg-lien-btn', t('Annuler')); an.type = 'button'; an.addEventListener('click', () => abandonner(m)); pied.appendChild(an);
      } else if (moi && !m.supprime_le && dernier) pied.appendChild(el('span', 'msg-statut ok', texteStatut(m)));
      if (!pied.querySelector('.msg-statut')) pied.classList.add('discret');
      b.title = heure(m.cree_le);
      b.appendChild(pied);
      const cote = el('span', 'msg-heure-cote', heure(m.cree_le)); cote.setAttribute('aria-hidden', 'true'); b.appendChild(cote);
      if (!m._local && !m.supprime_le) {
        const act = bouton('msg-b-act', t('Actions sur le message'), 'plus3');
        act.addEventListener('click', ev => { ev.stopPropagation(); menuMessage(act, m, moi); });
        b.appendChild(act);
        const re = bouton('msg-b-act msg-b-reac', t('Réagir'), 'smile');
        re.addEventListener('click', ev => {
          ev.stopPropagation(); fermerMenu();
          const menu = el('div', 'msg-menu msg-menu--barre'); menu.appendChild(barreReactions(m)); ouvrirMenu(menu, b);
        });
        b.appendChild(re);
        const rp = bouton('msg-b-act msg-b-rep', t('Répondre'), 'repondre'); rp.addEventListener('click', () => repondre(m)); b.appendChild(rp);
        ecouterGestes(corps, act, m, moi);
      }
      return b;
    }
    const poids = o => (!o ? '' : o < 1048576 ? Math.max(1, Math.round(o / 1024)) + ' ' + t('Ko') : (o / 1048576).toLocaleString(loc(), { maximumFractionDigits: 1 }) + ' ' + t('Mo'));
    const vignetteSure = v => (typeof v === 'string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');
    function dialoguePlein(cls, label) {
      const d = el('dialog', 'msg-visio ' + cls); d.setAttribute('aria-label', label);
      const x = bouton('msg-btn-ic msg-visio-x', t('Fermer'), 'x'); x.addEventListener('click', () => d.close()); d.appendChild(x);
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d);
      return d;
    }
    function noeudVideo(p) {
      const b = el('button', 'msg-video'); b.type = 'button'; b.setAttribute('aria-label', t('Lire la vidéo') + ' (' + mmss(p.duree || 0) + ')');
      const r = p.largeur && p.hauteur ? p.largeur / p.hauteur : 16 / 9; b.style.aspectRatio = String(r); b.style.setProperty('--r', r.toFixed(4));
      const v = vignetteSure(p.vignette); if (v) { const i = el('img'); i.src = v; i.alt = ''; b.appendChild(i); }
      const l = el('span', 'msg-video-lire'); l.appendChild(svg('lire')); b.appendChild(l);
      b.appendChild(el('span', 'msg-video-duree', mmss(p.duree || 0)));
      b.addEventListener('click', () => lireVideo(p));
      return b;
    }
    async function lireVideo(p) {
      arreterLecture();
      const d = dialoguePlein('msg-visio--video', t('Vidéo')), v = el('video');
      v.controls = true; v.playsInline = true; v.preload = 'auto'; const vi = vignetteSure(p.vignette); if (vi) v.poster = vi;
      d.appendChild(v); d.showModal();
      d.addEventListener('close', () => { v.pause(); v.removeAttribute('src'); v.load(); });
      let essais = 0;
      const charger = async pos => {
        let u = p.apercu; if (!u) { if (essais) M.urls.delete(p.chemin); [u] = await urlsSignees([p.chemin]); }
        if (!d.open) return; if (!u) throw new Error('indisponible');
        v.src = u; if (pos) v.currentTime = pos; v.play().catch(() => {});
      };
      const rate = () => { if (d.open) { d.close(); Y.toast(t('Impossible de lire cette vidéo sur cet appareil.'), 5000); } };
      v.addEventListener('error', () => { if (!d.open || !v.getAttribute('src')) return; if (essais++ || p.apercu) rate(); else charger(v.currentTime).catch(rate); });
      charger(0).catch(rate);
    }

    function noeudPdf(p) {
      const b = el('button', 'msg-pdf'); b.type = 'button';
      const i = el('span', 'msg-pdf-ic'); i.appendChild(svg('pdf')); b.appendChild(i);
      const x = el('span', 'msg-pdf-txt'), n = el('b', null, p.nom || t('Document PDF')); n.dir = 'auto'; x.appendChild(n); x.appendChild(el('span', null, 'PDF' + (p.taille ? ' · ' + poids(p.taille) : ''))); b.appendChild(x);
      b.setAttribute('aria-label', t('Ouvrir le PDF') + ' : ' + (p.nom || ''));
      b.addEventListener('click', () => ouvrirPdf(p));
      return b;
    }
    let pdfjs = null;
    const basePdf = () => new URL('js/vendor/pdfjs/', document.baseURI).href;
    const chargerPdfjs = () => pdfjs || (pdfjs = import(basePdf() + 'pdf.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = basePdf() + 'pdf.worker.mjs'; return m; }).catch(e => { pdfjs = null; throw e; }));
    async function ouvrirPdf(p) {
      const d = dialoguePlein('msg-visio--pdf', p.nom || t('Document PDF'));
      const tete = el('header', 'msg-pdf-tete'), n = el('b', null, p.nom || t('Document PDF')); n.dir = 'auto'; tete.appendChild(n);
      const pages = el('span', 'msg-pdf-n'); tete.appendChild(pages);
      const sauver = bouton('msg-btn-ic', t('Enregistrer le PDF'), 'charger'); sauver.disabled = true; tete.appendChild(sauver);
      tete.appendChild(d.querySelector('.msg-visio-x'));
      const zone = el('div', 'msg-pdf-pages'); zone.tabIndex = 0; zone.setAttribute('aria-label', t('Pages du document')); zone.appendChild(el('p', 'msg-pdf-info', t('Ouverture du PDF…')));
      d.appendChild(tete); d.appendChild(zone); d.showModal();
      let blob = p.blob || null, doc = null, obs = null;
      d.addEventListener('close', () => { if (obs) obs.disconnect(); if (doc) doc.loadingTask.destroy().catch(() => {}); });
      sauver.addEventListener('click', async () => {
        sauver.disabled = true; let r = 'erreur';
        const nom = /\.pdf$/i.test(p.nom || '') ? p.nom : (p.nom || 'document') + '.pdf';
        try { if (window.YAFichiers) r = await window.YAFichiers.enregistrer(blob, nom); } catch (e) {}
        sauver.disabled = false; if (d.open) pages.textContent = r === 'erreur' ? t('Échec de l’enregistrement') : r === 'annule' ? pages.textContent : t('PDF enregistré');
      });
      try {
        if (!blob) { const [u] = await urlsSignees([p.chemin]); const r = u && await fetch(u); if (!r || !r.ok) throw new Error('indisponible'); blob = new Blob([await r.arrayBuffer()], { type: 'application/pdf' }); }
        if (!d.open) return; sauver.disabled = false;
        const m = await chargerPdfjs(), b = basePdf();
        const ouvert = await m.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), cMapUrl: b + 'cmaps/', cMapPacked: true, standardFontDataUrl: b + 'standard_fonts/', wasmUrl: b + 'wasm/', iccUrl: b + 'iccs/', enableXfa: false, isEvalSupported: false }).promise;
        if (!d.open) { ouvert.loadingTask.destroy().catch(() => {}); return; }
        doc = ouvert; pages.textContent = doc.numPages + ' ' + t(doc.numPages > 1 ? 'pages' : 'page'); zone.textContent = '';
        const f1 = (await doc.getPage(1)).getViewport({ scale: 1 });
        const rendre = async (cadre, visible) => {
          const cv0 = cadre.querySelector('canvas');
          if (!visible) { if (cv0) { cv0.width = cv0.height = 0; cv0.remove(); } delete cadre.dataset.rendu; return; }
          if (cadre.dataset.rendu) return; cadre.dataset.rendu = '1';
          try {
            const pg = await doc.getPage(Number(cadre.dataset.page)), v1 = pg.getViewport({ scale: 1 });
            cadre.style.aspectRatio = v1.width + ' / ' + v1.height;
            const k = Math.min(2.5, cadre.clientWidth * Math.min(2, window.devicePixelRatio || 1) / v1.width), vp = pg.getViewport({ scale: Math.max(.5, k) });
            const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
            if (cadre.dataset.rendu && cadre.isConnected && !cadre.querySelector('canvas')) cadre.appendChild(cv);
          } catch (e) { delete cadre.dataset.rendu; }
        };
        obs = new IntersectionObserver(l => l.forEach(x => rendre(x.target, x.isIntersecting)), { root: zone, rootMargin: '600px 0px' });
        for (let i = 1; i <= doc.numPages; i++) { const c = el('div', 'msg-pdf-page'); c.dataset.page = i; c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('Page') + ' ' + i); c.style.aspectRatio = f1.width + ' / ' + f1.height; zone.appendChild(c); obs.observe(c); }
      } catch (e) {
        if (!d.open) return;
        zone.textContent = ''; zone.appendChild(el('p', 'msg-pdf-info', t(e && e.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe : enregistrez-le pour l’ouvrir.' : 'Impossible d’afficher ce PDF ici.')));
      }
    }

    function carteLien(texte) {
      const m = /\bhttps?:\/\/[^\s<>"'`]+/i.exec(texte); if (!m) return null;
      let u; try { u = new URL(m[0].replace(/[.,;:!?)\]}»”’]+$/, '')); } catch (e) { return null; }
      const hote = u.hostname.replace(/^(www|m)\./, ''), carte = (titre, sous, image, agir) => {
        const b = el('button', 'msg-carte'); b.type = 'button';
        if (image) { const i = el('img'); i.src = image; i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.remove(); b.appendChild(i); }
        const x = el('span', 'msg-carte-txt'), n = el('b', null, titre); n.dir = 'auto'; x.appendChild(n); x.appendChild(el('span', null, sous)); b.appendChild(x);
        b.addEventListener('click', agir); return b;
      };
      const yt = /^(youtube\.com|youtube-nocookie\.com)$/.test(hote) ? (u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1]) : hote === 'youtu.be' ? u.pathname.slice(1, 12) : null;
      if (yt && /^[\w-]{11}$/.test(yt)) return carte(t('Vidéo YouTube'), t('Toucher pour regarder ici'), 'https://i.ytimg.com/vi/' + yt + '/mqdefault.jpg', () => {
        arreterLecture();
        const d = dialoguePlein('msg-visio--yt', t('Vidéo YouTube')), f = el('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + yt + '?autoplay=1&playsinline=1&rel=0'; f.title = t('Vidéo YouTube'); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
        d.appendChild(f); d.showModal();
      });
      const A = Y.A || {};
      if (u.hostname === location.hostname && /\/academy\.html$/.test(u.pathname)) {
        const k = u.hash.match(/^#(video|playlist|formation|note)-([\w-]{1,80})$/); if (!k) return null;
        const liste = { video: A.videos, playlist: A.playlists, formation: A.playlists, note: A.notes }[k[1]] || [], x = liste.find(z => z.id === k[2]);
        return x ? carte(t(x.titre), t({ video: 'Leçon', note: 'Note de cours' }[k[1]] || 'Formation') + ' · Yousfi Academy', '', () => { location.hash = u.hash; }) : null;
      }
      return null;
    }

    async function chargerImages(imgs) {
      try {
        const urls = await urlsSignees(imgs.map(i => i.dataset.chemin));
        imgs.forEach((im, i) => { if (urls[i]) im.src = urls[i]; else im.closest('.msg-img').classList.add('indispo'); });
      } catch (e) {}
    }
    function visionneuse(pieces, i0, alt) {
      const d = el('dialog', 'msg-visio');
      const fermer = bouton('msg-btn-ic msg-visio-x', t('Fermer'), 'x');
      const im = el('img'); im.alt = alt;
      let i = i0;
      const montrer = async () => {
        const p = pieces[i];
        im.src = p.apercu || (await urlsSignees([p.chemin]))[0] || '';
        compteur.textContent = pieces.length > 1 ? (i + 1) + ' / ' + pieces.length : '';
      };
      const compteur = el('span', 'msg-visio-n');
      d.appendChild(fermer); d.appendChild(im); d.appendChild(compteur);
      if (pieces.length > 1) {
        const prec = bouton('msg-btn-ic msg-visio-prec', t('Image précédente'), 'retour');
        const suiv = bouton('msg-btn-ic msg-visio-suiv', t('Image suivante'), 'retour');
        prec.addEventListener('click', () => { i = (i + pieces.length - 1) % pieces.length; montrer(); });
        suiv.addEventListener('click', () => { i = (i + 1) % pieces.length; montrer(); });
        d.appendChild(prec); d.appendChild(suiv);
        d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const avance = (e.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl'); i = (i + (avance ? 1 : pieces.length - 1)) % pieces.length; montrer(); } });
      }
      fermer.addEventListener('click', () => d.close());
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d);
      d.showModal();
      montrer();
    }

    let menuOuvert = null;
    const fermerMenu = () => { if (menuOuvert) { menuOuvert.remove(); menuOuvert = null; } };
    document.addEventListener('click', e => { if (menuOuvert && !menuOuvert.contains(e.target)) fermerMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fermerMenu(); });
    function ouvrirMenu(menu, parent) {
      parent.appendChild(menu); menuOuvert = menu;
      const premier = menu.querySelector('button'); if (premier) premier.focus({ preventScroll: true });
      menu.scrollIntoView({ block: 'nearest' });
    }
    function menuMessage(ancre, m, moi) {
      fermerMenu();
      const cadre = el('div', 'msg-menu'); cadre.appendChild(barreReactions(m));
      cadre.appendChild(el('p', 'msg-menu-heure', libelleJour(m.cree_le) + ' · ' + heure(m.cree_le) + (m.modifie_le ? ' · ' + t('modifié') : '')));
      const menu = el('div', 'msg-menu-actions'); menu.setAttribute('role', 'menu'); cadre.appendChild(menu);
      const item = (txt, f, danger) => { const b = el('button', danger ? 'danger' : null, t(txt)); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.addEventListener('click', () => { fermerMenu(); f(); }); menu.appendChild(b); };
      const cv = conv(m.conversation_id); item('Répondre', () => repondre(m)); if (transferable(m)) item('Transférer', () => transferer(m));
      if (cv && (cv.type === 'direct' ? !cv.bloque : cv.role !== 'membre')) item(m.epingle_le ? 'Désépingler' : 'Épingler en haut', () => epingler(m));
      if (m.contenu) item('Copier le texte', () => { try { navigator.clipboard.writeText(m.contenu); Y.toast(t('Texte copié.')); } catch (e) {} });
      if (moi && m.type === 'texte') item('Modifier', () => editer(m));
      if (!moi) item('Signaler', () => signaler(m), true);
      item('Supprimer', () => supprimer(m, moi), true);
      ouvrirMenu(cadre, ancre.parentNode);
    }
    function editer(m) {
      const b = document.querySelector('.msg-b[data-id="' + m.id + '"] .msg-b-corps'); if (!b) return;
      b.textContent = '';
      const ta = el('textarea', 'msg-edition'); ta.value = m.contenu; ta.maxLength = MAX; ta.rows = 3; ta.dir = 'auto';
      ta.setAttribute('aria-label', t('Modifier le message'));
      const ok = el('button', 'btn btn--primary btn--sm', t('Enregistrer')); ok.type = 'button';
      const an = el('button', 'btn btn--ghost btn--sm', t('Annuler')); an.type = 'button';
      an.addEventListener('click', () => dessinerFil());
      ok.addEventListener('click', async () => {
        const v = ta.value.trim(); if (!v || v === m.contenu) { dessinerFil(); return; }
        ok.disabled = true;
        const { error } = await M.sb.rpc('modifier_message', { p_id: m.id, p_contenu: v });
        if (error) { ok.disabled = false; Y.toast(erreur(error)); return; }
        m.contenu = v; m.modifie_le = new Date().toISOString(); dessinerFil(); planifierListe();
      });
      ta.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); dessinerFil(); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok.click(); } });
      const act = el('div', 'msg-edition-act'); act.appendChild(an); act.appendChild(ok);
      b.appendChild(ta); b.appendChild(act); ta.focus();
    }
    function choisirSuppression(titre, choix) {
      const d = el('dialog', 'msg-dialogue msg-suppr'), h = el('h2', null, titre); h.dir = 'auto'; d.appendChild(h);
      d.appendChild(el('p', null, t('Cette action est définitive.')));
      const err = el('p', 'msg-erreur'); err.setAttribute('role', 'alert');
      const act = el('div', 'msg-suppr-choix');
      choix.forEach(([txt, f]) => {
        const b = el('button', 'btn btn--ghost msg-danger', t(txt)); b.type = 'button';
        b.addEventListener('click', async () => {
          const tous = act.querySelectorAll('button'); tous.forEach(x => { x.disabled = true; }); err.textContent = '';
          try { await f(); d.close(); d.remove(); } catch (e) { err.textContent = erreur(e); tous.forEach(x => { x.disabled = false; }); }
        });
        act.appendChild(b);
      });
      const an = el('button', 'btn btn--ghost', t('Annuler')); an.type = 'button'; an.addEventListener('click', () => { d.close(); d.remove(); }); act.appendChild(an);
      d.appendChild(err); d.appendChild(act);
      d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); an.focus();
    }
    function supprimer(m, moi) {
      const choix = [['Supprimer pour moi', () => masquer(m)]];
      if (moi) choix.push(['Supprimer pour tout le monde', () => supprimerPourTous(m)]);
      choisirSuppression(t('Supprimer ce message ?'), choix);
    }
    async function masquer(m) {
      const { error } = await M.sb.rpc('masquer_message', { p_id: m.id });
      if (error) throw error;
      const fil = M.fils.get(m.conversation_id); if (fil) fil.items = fil.items.filter(x => x.id !== m.id);
      dessinerFil(); planifierListe();
    }
    function supprimerConversation(c) {
      const groupe = c.type === 'groupe';
      const faire = tous => async () => {
        const { data, error } = await M.sb.rpc('supprimer_conversation', { p_conversation: c.id, p_pour_tous: tous });
        if (error) throw error;
        if (data && data.length) M.sb.storage.from(BUCKET).remove(data).then(() => {}, () => {});
        M.fils.delete(c.id); M.infos = false;
        await rafraichirListe();
        if (M.ouverte === c.id && !groupe) location.hash = 'messages';
        else if (M.ouverte === c.id) { await chargerFil(c.id); dessiner(); }
        Y.toast(t(groupe ? 'Discussion vidée.' : 'Conversation supprimée.'));
      };
      const choix = [[groupe ? 'Vider pour moi' : 'Supprimer pour moi', faire(false)]];
      if (groupe ? c.role === 'proprietaire' : !c.bloque) choix.push([groupe ? 'Vider pour tout le monde' : 'Supprimer des deux côtés', faire(true)]);
      choisirSuppression(t(groupe ? 'Vider la discussion ?' : 'Supprimer la conversation ?') + ' ' + nomConv(c), choix);
    }
    function boutonSuppression(c) {
      const b = el('button', 'btn btn--ghost msg-danger', t(c.type === 'groupe' ? 'Vider la discussion' : 'Supprimer la conversation')); b.type = 'button';
      b.addEventListener('click', () => supprimerConversation(c));
      return b;
    }
    async function supprimerPourTous(m) {
      const { data, error } = await M.sb.rpc('supprimer_message', { p_id: m.id });
      if (error) throw error;
      m.supprime_le = new Date().toISOString(); m.contenu = ''; m.message_pieces = [];
      if (data && data.length) M.sb.storage.from(BUCKET).remove(data).then(() => {}, () => {});
      dessinerFil(); planifierListe();
    }
    function signaler(m) {
      const d = el('dialog', 'msg-dialogue');
      const f = el('form'); f.method = 'dialog';
      f.appendChild(el('h2', null, t('Signaler ce message')));
      f.appendChild(el('p', 'msg-aide', t('L’équipe de modération verra ce message et les quelques messages autour, rien d’autre.')));
      const raisons = [['spam', 'Spam ou publicité'], ['harcelement', 'Harcèlement ou menace'], ['inapproprie', 'Contenu inapproprié'], ['autre', 'Autre raison']];
      const fs = el('fieldset'); fs.appendChild(el('legend', 'msg-sr', t('Raison')));
      raisons.forEach(([v, l], i) => { const lab = el('label', 'msg-option'); const r = el('input'); r.type = 'radio'; r.name = 'raison'; r.value = v; if (!i) r.checked = true; lab.appendChild(r); lab.appendChild(el('span', null, t(l))); fs.appendChild(lab); });
      f.appendChild(fs);
      const lab = el('label', 'msg-champ'); lab.appendChild(el('span', null, t('Précisions (facultatif)')));
      const ta = el('textarea'); ta.maxLength = 500; ta.rows = 3; lab.appendChild(ta); f.appendChild(lab);
      const err = el('p', 'msg-erreur'); err.setAttribute('role', 'alert'); f.appendChild(err);
      const act = el('div', 'msg-dialogue-act');
      const an = el('button', 'btn btn--ghost', t('Annuler')); an.type = 'button'; an.addEventListener('click', () => d.close());
      const ok = el('button', 'btn btn--primary', t('Envoyer le signalement')); ok.type = 'submit';
      act.appendChild(an); act.appendChild(ok); f.appendChild(act);
      f.addEventListener('submit', async e => {
        e.preventDefault(); ok.disabled = true;
        const { error } = await M.sb.rpc('signaler_message', { p_message: m.id, p_raison: f.raison.value, p_details: ta.value });
        ok.disabled = false;
        if (error) { err.textContent = erreur(error); return; }
        d.close(); Y.toast(t('Merci. Le message a été signalé à la modération.'));
      });
      d.appendChild(f);
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d); d.showModal();
    }

    function saisie(cid) {
      const f = el('form', 'msg-saisie'); f.noValidate = true;
      const rp = el('div', 'msg-reponse'); rp.hidden = true; f.appendChild(rp);
      const ap = el('ul', 'msg-apercus'); ap.hidden = true; f.appendChild(ap);
      const ligne = el('div', 'msg-saisie-ligne');
      const fichier = el('input'); fichier.type = 'file'; fichier.accept = 'image/*'; fichier.multiple = !window.YAAndroid; fichier.hidden = true;
      const choisir = accept => { const i = el('input'); i.type = 'file'; i.accept = accept; i.hidden = true; f.appendChild(i); i.addEventListener('change', () => { ajouterFichiers([...i.files]); i.remove(); }); i.addEventListener('cancel', () => i.remove()); i.click(); };
      const plus = bouton('msg-btn-ic msg-btn-joindre', t('Joindre'), 'joindre'); plus.setAttribute('aria-haspopup', 'menu');
      plus.addEventListener('click', ev => {
        ev.stopPropagation(); if (menuOuvert && menuOuvert.classList.contains('msg-menu--joindre')) { fermerMenu(); return; }
        fermerMenu();
        const menu = el('div', 'msg-menu msg-menu--joindre'); menu.setAttribute('role', 'menu');
        [['image', 'Photo', () => fichier.click()], ['video', 'Vidéo', () => choisir('video/*')], ['pdf', 'Document PDF', () => choisir('application/pdf')], ['lien', 'Lien', () => ajouterLien(cid)]].forEach(([ic, nom, agir]) => {
          const b = bouton('msg-joindre-' + ic, '', ic, t(nom)); b.setAttribute('role', 'menuitem'); b.addEventListener('click', () => { fermerMenu(); agir(); }); menu.appendChild(b);
        });
        menu.appendChild(el('p', 'msg-menu-note', t('Fichiers effacés après 7 jours')));
        ouvrirMenu(menu, f);
      });
      const bi = bouton('msg-btn-ic msg-btn-image', t('Ajouter des images'), 'image');
      bi.addEventListener('click', () => fichier.click());
      fichier.addEventListener('change', () => { ajouterFichiers([...fichier.files]); fichier.value = ''; });
      const ta = el('textarea', 'msg-champ-texte'); ta.rows = 1; ta.placeholder = t('Écrire un message…'); ta.dir = 'auto';
      ta.setAttribute('aria-label', t('Écrire un message'));
      ta.value = M.brouillons.get(cid) || '';
      const env = bouton('msg-envoyer', t('Envoyer'), 'envoyer');
      env.type = 'submit';
      const mic = bouton('msg-btn-ic msg-btn-micro', t('Enregistrer un vocal'), 'micro');
      mic.addEventListener('click', () => demarrerVocal(cid));
      ligne.appendChild(fichier); ligne.appendChild(bi); ligne.appendChild(ta); ligne.appendChild(plus); ligne.appendChild(mic); ligne.appendChild(env);
      f.appendChild(ligne);
      const info = el('p', 'msg-compteur'); info.setAttribute('aria-live', 'polite'); f.appendChild(info);
      const ajuster = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'; };
      ta.addEventListener('input', () => { M.brouillons.set(cid, ta.value); ajuster(); majSaisie(cid); });
      ta.addEventListener('keydown', e => { if (e.key === 'Escape' && M.reponses.delete(cid)) { e.stopPropagation(); majSaisie(cid); } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && pref('entree', !matchMedia('(pointer: coarse)').matches)) { e.preventDefault(); f.requestSubmit(); } });
      ta.addEventListener('paste', e => { const imgs = [...(e.clipboardData ? e.clipboardData.files : [])].filter(x => /^(image|video)\/|^application\/pdf$/.test(x.type)); if (imgs.length) { e.preventDefault(); ajouterFichiers(imgs); } });
      f.addEventListener('submit', e => { e.preventDefault(); envoyer(cid, ta); });
      setTimeout(ajuster, 0);
      if (M.rec && M.rec.cid !== cid) annulerVocal();
      else if (M.rec) setTimeout(barreVocal, 0);
      return f;
    }
    function majSaisie(cid) {
      const f = document.querySelector('.msg-saisie'); if (!f) return;
      const ta = f.querySelector('textarea'), env = f.querySelector('.msg-envoyer'), info = f.querySelector('.msg-compteur');
      const c = conv(cid);
      const bloque = c && (c.bloque || c.autre_inactif);
      const n = ta.value.length;
      f.querySelector('.msg-btn-joindre').disabled = !!bloque || !!M.envoiImages;
      ta.disabled = !!bloque; f.querySelector('.msg-btn-ic').disabled = !!bloque || !!M.envoiImages;
      if (bloque) { ta.placeholder = c.bloque ? t('Échanges bloqués : débloquez ce compte pour écrire.') : t('Ce compte n’est plus disponible.'); }
      env.disabled = !!bloque || n > MAX || (!ta.value.trim() && !M.pieces.length) || !!M.envoiImages;
      const mic = f.querySelector('.msg-btn-micro'), vide = !ta.value.trim() && !M.pieces.length;
      mic.hidden = !vide; mic.disabled = !!bloque || !!M.envoiImages; env.hidden = vide;
      info.textContent = n > MAX - 200 ? n + ' / ' + MAX : '';
      info.classList.toggle('ko', n > MAX);
      const rp = f.querySelector('.msg-reponse'); let o = M.reponses.get(cid); if (o) o = citation(cid, o.id) || o; if (o && (o.supprime_le || bloque)) { M.reponses.delete(cid); o = null; }
      const cle = o ? o.id + o.contenu : ''; if (rp.dataset.cle !== cle) {
        rp.dataset.cle = cle; rp.textContent = '';
        if (o) { const z = el('div'), n = el('b', null, o.auteur_id === M.moi ? t('Réponse à votre message') : t('Réponse à {a}').replace('{a}', auteurDe(o))), s = el('span', null, resume(o)), k = bouton('msg-reponse-x', t('Annuler la réponse'), 'x'); s.dir = 'auto'; z.appendChild(n); z.appendChild(s); k.addEventListener('click', () => { M.reponses.delete(cid); majSaisie(cid); ta.focus(); }); rp.appendChild(svg('repondre')); rp.appendChild(z); rp.appendChild(k); }
      }
      rp.hidden = !o;
      const ap = f.querySelector('.msg-apercus');
      ap.textContent = ''; ap.hidden = !M.pieces.length;
      M.pieces.forEach((p, i) => {
        const li = el('li');
        if (p.genre === 'fichier') { li.className = 'pdf'; li.appendChild(svg('pdf')); const n = el('span', null, p.nom); n.dir = 'auto'; li.appendChild(n); }
        else if (p.genre === 'video') { li.className = 'video'; if (p.vignette) { const im = el('img'); im.src = p.vignette; im.alt = t('Aperçu de la vidéo'); li.appendChild(im); } li.appendChild(svg('lire')); }
        else { const im = el('img'); im.src = p.apercu; im.alt = t('Aperçu de l’image') + ' ' + (i + 1); im.onerror = () => { im.hidden = true; }; li.appendChild(im); }
        if (p.etat === 'prep') { const k = el('span', 'msg-apercu-prep', p.avance ? p.avance + ' %' : '…'); li.appendChild(k); p.noeud = k; }
        const x = bouton('msg-puce-x', t(p.genre && p.genre !== 'image' ? 'Retirer le fichier' : 'Retirer l’image'), 'x');
        x.addEventListener('click', () => { p.annule = true; if (p.apercu) URL.revokeObjectURL(p.apercu); M.pieces.splice(i, 1); majSaisie(cid); });
        li.appendChild(x); ap.appendChild(li);
      });
    }
    function viderPieces() { M.pieces.forEach(p => { try { URL.revokeObjectURL(p.apercu); } catch (e) {} }); M.pieces = []; }
    function brancherDepot(zone, cid) {
      zone.addEventListener('dragover', e => { if ([...(e.dataTransfer ? e.dataTransfer.types : [])].includes('Files')) { e.preventDefault(); zone.classList.add('depot'); } });
      zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('depot'); });
      zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('depot'); ajouterFichiers([...(e.dataTransfer ? e.dataTransfer.files : [])]); });
    }
    function ajouterLien(cid) {
      const d = el('dialog', 'msg-dialogue'), f = el('form');
      f.appendChild(el('h2', null, t('Ajouter un lien')));
      const l = el('label', 'msg-champ'); l.appendChild(el('span', null, t('Adresse du lien')));
      const i = el('input'); i.type = 'text'; i.inputMode = 'url'; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false; i.maxLength = 1000; i.placeholder = 'https://'; i.dir = 'ltr'; l.appendChild(i); f.appendChild(l);
      const err = el('p', 'msg-erreur'); err.setAttribute('role', 'alert'); f.appendChild(err);
      const act = el('div', 'msg-dialogue-act'), an = el('button', 'btn btn--ghost', t('Annuler')), ok = el('button', 'btn btn--primary', t('Ajouter'));
      an.type = 'button'; an.addEventListener('click', () => d.close()); ok.type = 'submit'; act.appendChild(an); act.appendChild(ok); f.appendChild(act);
      f.addEventListener('submit', e => {
        e.preventDefault(); let v = i.value.trim(), u = null; if (v && !/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
        try { u = new URL(v); } catch (x) {}
        if (!u || !/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$/i.test(u.hostname) || /\s/.test(v)) { err.textContent = t('Ce lien n’est pas valable. Exemple : https://youtube.com/…'); return; }
        const ta = document.querySelector('.msg-champ-texte'); d.close();
        if (!ta || M.ouverte !== cid) return;
        ta.value = (ta.value.trim() ? ta.value.replace(/\s+$/, '') + ' ' : '') + u.href; ta.dispatchEvent(new Event('input')); ta.focus();
      });
      d.appendChild(f); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); i.focus();
    }
    const VIDEO_MAX = 180, VIDEO_DIRECT = 12582912, FICHIER_MAX = 26214400;
    function nettoyerMp4(tampon) {
      const v = new DataView(tampon), u = new Uint8Array(tampon); let h264 = false;
      const nom = i => String.fromCharCode(u[i], u[i + 1], u[i + 2], u[i + 3]);
      const visiter = (a, b) => {
        while (a + 8 <= b) {
          let s = v.getUint32(a), h = 8; const n = nom(a + 4);
          if (s === 1 && a + 16 <= b) { s = Number(v.getBigUint64(a + 8)); h = 16; } else if (s === 0) s = b - a;
          if (s < h || a + s > b) return;
          if (n === 'udta' || n === 'meta' || n === 'uuid') { u.set([102, 114, 101, 101], a + 4); u.fill(0, a + h, a + s); }
          else if (n === 'moov' || n === 'trak' || n === 'mdia' || n === 'minf' || n === 'stbl') visiter(a + h, a + s);
          else if (n === 'stsd') for (let i = a + h; i + 4 < a + s; i++) if (u[i] === 97 && u[i + 1] === 118 && u[i + 2] === 99 && (u[i + 3] === 49 || u[i + 3] === 51)) { h264 = true; break; }
          a += s;
        }
      };
      visiter(0, u.length);
      return { blob: new Blob([u], { type: 'video/mp4' }), h264 };
    }
    async function preparerVideo(fi, p, avance) {
      const url = URL.createObjectURL(fi), v = document.createElement('video');
      v.playsInline = true; v.muted = true; v.preload = 'auto'; v.className = 'msg-video-travail'; document.body.appendChild(v);
      const stop = []; const evt = (n, ms) => new Promise((ok, ko) => { const g = setTimeout(() => ko(new Error('delai ' + n)), ms); v.addEventListener(n, () => { clearTimeout(g); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(g); ko(new Error('decodage')); }, { once: true }); });
      try {
        const pret = evt('loadeddata', 20000); v.src = url; v.load(); await pret;
        let duree = v.duration;
        if (duree === Infinity) { const c = evt('durationchange', 4000).catch(() => {}); v.currentTime = 1e7; await c; duree = v.duration; }
        if (!isFinite(duree) || !duree || !v.videoWidth) throw new Error('decodage');
        if (duree > VIDEO_MAX + 2) throw new Error('longue');
        const place = evt('seeked', 6000).catch(() => {}); v.currentTime = Math.min(.5, duree / 3); await place;
        const cv = document.createElement('canvas'), cx = cv.getContext('2d'), W = v.videoWidth, H = v.videoHeight;
        const kv = Math.min(1, 320 / Math.max(W, H)); cv.width = Math.round(W * kv); cv.height = Math.round(H * kv); cx.drawImage(v, 0, 0, cv.width, cv.height);
        let vignette = ''; for (const q of [.6, .4, .2]) { vignette = cv.toDataURL('image/webp', q); if (!vignette.startsWith('data:image/webp')) vignette = cv.toDataURL('image/jpeg', q); if (vignette.length < 19000) break; }
        if (vignette.length >= 19000) vignette = '';
        p.vignette = vignette; avance(0);
        const infos = { largeur: W, hauteur: H, duree: Math.max(500, Math.min(185000, Math.round(duree * 1000))), vignette };
        let direct = null;
        const mp4 = /mp4|quicktime|m4v/i.test(fi.type) || /\.(mp4|m4v|mov)$/i.test(fi.name || '');
        if (fi.size <= FICHIER_MAX) {
          if (mp4) { const n = nettoyerMp4(await fi.arrayBuffer()); direct = { blob: n.blob, mime: 'video/mp4', ext: 'mp4' }; if (fi.size <= VIDEO_DIRECT && n.h264) return Object.assign(infos, direct); }
          else if (/webm/i.test(fi.type)) { direct = { blob: new Blob([fi], { type: 'video/webm' }), mime: 'video/webm', ext: 'webmv' }; if (fi.size <= VIDEO_DIRECT) return Object.assign(infos, direct); }
        }
        try {
          const type = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm'].find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x));
          if (!type || !cv.captureStream) throw new Error('compression');
          const k = Math.min(1, 854 / Math.max(W, H)); cv.width = Math.round(W * k / 2) * 2; cv.height = Math.round(H * k / 2) * 2;
          const retour = evt('seeked', 6000).catch(() => {}); v.currentTime = 0; await retour; cx.drawImage(v, 0, 0, cv.width, cv.height);
          const flux = cv.captureStream(30); stop.push(() => flux.getTracks().forEach(x => x.stop()));
          try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); stop.push(() => ctx.close().catch(() => {})); if (ctx.state === 'suspended') await Promise.race([ctx.resume(), new Promise(x => setTimeout(x, 800))]); const d = ctx.createMediaStreamDestination(); ctx.createMediaElementSource(v).connect(d); v.muted = false; d.stream.getAudioTracks().forEach(x => flux.addTrack(x)); } catch (e) {}
          const mr = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: Math.min(1300000, Math.round(20e6 * 8 / duree)), audioBitsPerSecond: 64000 }), bouts = [];
          mr.addEventListener('dataavailable', e => { if (e.data.size) bouts.push(e.data); });
          const fini = new Promise(ok => mr.addEventListener('stop', ok));
          await new Promise((ok, ko) => {
            let g = 0, dernier = -1, fige = Date.now();
            const fin = f => { clearInterval(surv); cancelAnimationFrame(g); document.removeEventListener('visibilitychange', vis); f(); };
            const vis = () => { if (document.hidden) { v.pause(); if (mr.state === 'recording') mr.pause(); } else { if (mr.state === 'paused') mr.resume(); v.play().catch(() => fin(() => ko(new Error('compression')))); fige = Date.now(); } };
            const image = () => { cx.drawImage(v, 0, 0, cv.width, cv.height); g = requestAnimationFrame(image); };
            const surv = setInterval(() => { if (p.annule) return fin(() => ko(new Error('annule'))); if (document.hidden) { fige = Date.now(); return; } if (v.currentTime !== dernier) { dernier = v.currentTime; fige = Date.now(); } else if (Date.now() - fige > 8000) return fin(() => ko(new Error('compression'))); avance(Math.min(99, Math.round(v.currentTime / duree * 100))); }, 400);
            v.addEventListener('ended', () => fin(ok), { once: true }); document.addEventListener('visibilitychange', vis);
            mr.start(1000); image();
            v.play().catch(() => { v.muted = true; return v.play(); }).catch(() => fin(() => ko(new Error('compression'))));
          });
          mr.stop(); await fini;
          const mime = type.split(';')[0], blob = new Blob(bouts, { type: mime });
          if (!blob.size || blob.size > FICHIER_MAX) throw new Error('compression');
          return Object.assign(infos, { largeur: cv.width, hauteur: cv.height, blob, mime, ext: mime === 'video/mp4' ? 'mp4' : 'webmv' });
        } catch (e) { if (p.annule || !direct) throw e; return Object.assign(infos, direct); }
      } finally { stop.forEach(f => f()); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); }
    }
    async function copieLocale(fi) {
      for (let k = 0; ; k++) {
        try { return new File([await fi.arrayBuffer()], fi.name || 'fichier', { type: fi.type }); }
        catch (e) { if (k >= 2) throw new Error('illisible'); await new Promise(ok => setTimeout(ok, 400)); }
      }
    }
    async function ajouterAutre(fi, genre, cid) {
      const p = { genre, etat: 'prep', nom: (fi.name || 'document.pdf').slice(0, 120), taille: fi.size };
      if (genre === 'fichier') {
        if (fi.size > 15728640) { Y.toast(t('PDF trop lourd : 15 Mo au maximum.')); return; }
        try { fi = await copieLocale(fi); } catch (e) { Y.toast(t('Le téléphone n’a pas pu lire ce fichier. Enregistrez-le d’abord sur l’appareil, puis choisissez-le à nouveau.'), 7000); return; }
        const debut = new Uint8Array(await fi.slice(0, 1024).arrayBuffer()); let s = ''; debut.forEach(x => { s += String.fromCharCode(x); });
        if (!s.includes('%PDF-')) { Y.toast(t('Ce fichier n’est pas un PDF valable.')); return; }
        Object.assign(p, { etat: 'pret', blob: new Blob([fi], { type: 'application/pdf' }), mime: 'application/pdf', ext: 'pdf' });
        M.pieces.push(p); majSaisie(cid); return;
      }
      M.pieces.push(p); majSaisie(cid);
      try {
        if (fi.size <= FICHIER_MAX) fi = await copieLocale(fi);
        if (p.annule) return;
        const r = await preparerVideo(fi, p, n => { p.avance = n; if (n && p.noeud && p.noeud.isConnected) p.noeud.textContent = n + ' %'; else if (M.ouverte === cid) majSaisie(cid); });
        if (p.annule) return;
        Object.assign(p, r, { etat: 'pret', taille: r.blob.size, apercu: URL.createObjectURL(r.blob) });
      } catch (e) {
        const i = M.pieces.indexOf(p); if (i >= 0) M.pieces.splice(i, 1);
        if (!p.annule) {
          const m = (e && e.message) || '';
          Y.toast(t(m === 'illisible' ? 'Le téléphone n’a pas pu lire ce fichier. Enregistrez-le d’abord sur l’appareil, puis choisissez-le à nouveau.' : m === 'longue' ? 'Vidéo trop longue : 3 minutes au maximum.' : m === 'compression' ? 'Vidéo trop lourde pour être préparée sur cet appareil. Choisissez-en une plus courte.' : 'Vidéo illisible sur cet appareil.'), 6000);
          if (m !== 'longue' && m !== 'illisible' && window.YASupa.signalerErreur) window.YASupa.signalerErreur('Messagerie : vidéo non préparée (' + (fi.type || 'type inconnu') + ', ' + Math.round(fi.size / 1024) + ' Ko) ' + m, 'messagerie');
        }
      }
      if (M.ouverte === cid) majSaisie(cid);
    }
    async function ajouterFichiers(fichiers) {
      const cid = M.ouverte; if (!cid) return;
      for (const fi of fichiers) {
        const genre = /^application\/pdf$/i.test(fi.type) || /\.pdf$/i.test(fi.name || '') ? 'fichier' : /^video\//i.test(fi.type) || /\.(mp4|mov|m4v|webm)$/i.test(fi.name || '') ? 'video' : 'image';
        if (M.pieces.length && (genre !== 'image' || M.pieces.some(p => p.genre && p.genre !== 'image'))) { Y.toast(t('Envoyez une seule vidéo ou un seul PDF par message, sans images.'), 5000); break; }
        if (genre !== 'image') { await ajouterAutre(fi, genre, cid); continue; }
        if (M.pieces.length >= MAX_IMAGES) { Y.toast(t(ERREURS['YA:trop_images'])); break; }
        if (/svg/i.test(fi.type) || /\.svgz?$/i.test(fi.name || '') || (fi.type && !/^image\/|^application\/octet-stream$/i.test(fi.type))) { Y.toast(t('Format refusé : JPEG, PNG ou WebP uniquement.')); continue; }
        if (fi.size > 25 * 1024 * 1024) { Y.toast(t('Image trop lourde (25 Mo au maximum avant compression).')); continue; }
        const brut = URL.createObjectURL(fi);
        const p = { etat: 'prep', apercu: brut };
        M.pieces.push(p); majSaisie(cid);
        try { Object.assign(p, await compresser(fi), { etat: 'pret' }); URL.revokeObjectURL(brut); }
        catch (e) {
          const i = M.pieces.indexOf(p); if (i >= 0) M.pieces.splice(i, 1);
          URL.revokeObjectURL(brut);
          const heic = /hei[cf]/i.test(fi.type) || /\.hei[cf]$/i.test(fi.name || '');
          Y.toast(t(heic ? 'Photo HEIC illisible sur cet appareil. Réglez l’appareil photo sur JPEG, ou envoyez une capture d’écran.' : 'Image illisible. Choisissez une photo JPEG, PNG ou WebP.'), 6000);
          if (window.YASupa.signalerErreur) window.YASupa.signalerErreur('Messagerie : image illisible (' + (fi.type || 'type inconnu') + ', ' + Math.round(fi.size / 1024) + ' Ko) ' + ((e && e.message) || ''), 'messagerie');
        }
        if (M.ouverte === cid) majSaisie(cid);
      }
    }
    async function compresser(fi) {
      let src, w, h, fermer = () => {};
      const u = URL.createObjectURL(fi);
      try {
        src = await new Promise((ok, ko) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ko(new Error('decodage')); i.src = u; });
        w = src.naturalWidth; h = src.naturalHeight; fermer = () => URL.revokeObjectURL(u);
      } catch (e) {
        URL.revokeObjectURL(u);
        src = window.YASupa.estHeic && await window.YASupa.estHeic(fi) ? await window.YASupa.decoderHeic(fi) : await createImageBitmap(fi);
        w = src.width; h = src.height; fermer = () => src.close();
      }
      if (!w || !h) throw new Error('image');
      const k = Math.min(1, 1600 / Math.max(w, h));
      const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cw, ch); cx.drawImage(src, 0, 0, cw, ch); fermer();
      const blob = (type, q) => new Promise(ok => cv.toBlob(ok, type, q));
      let b = await blob('image/webp', 0.8), mime = 'image/webp', ext = 'webp';
      if (!b || b.type !== 'image/webp') { b = await blob('image/jpeg', 0.82); mime = 'image/jpeg'; ext = 'jpg'; }
      if (b && b.size > 900 * 1024) b = await blob(mime, 0.65);
      if (!b || b.size > 5 * 1024 * 1024) throw new Error('lourd');
      return { blob: b, mime, ext, largeur: cw, hauteur: ch, apercu: URL.createObjectURL(b) };
    }
    function televerser(chemin, p, progres) {
      return new Promise((ok, ko) => {
        const x = new XMLHttpRequest();
        x.open('POST', CFG.url + '/storage/v1/object/' + BUCKET + '/' + chemin.split('/').map(encodeURIComponent).join('/'));
        x.setRequestHeader('Authorization', 'Bearer ' + M.jeton);
        x.setRequestHeader('apikey', CFG.cle);
        x.setRequestHeader('Content-Type', p.mime);
        x.setRequestHeader('x-upsert', 'false');
        x.setRequestHeader('cache-control', 'max-age=300');
        x.upload.onprogress = e => { if (e.lengthComputable) progres(e.loaded / e.total); };
        x.timeout = p.blob.size > 6e6 ? 900000 : 180000;
        x.onload = () => {
          const rep = String(x.responseText || '');
          if ((x.status >= 200 && x.status < 300) || x.status === 409 || /Duplicate|already exists/i.test(rep)) return ok();
          if (window.YASupa.signalerErreur) window.YASupa.signalerErreur('Messagerie : envoi de fichier refusé ' + x.status + ' ' + rep.slice(0, 200), 'messagerie');
          ko(new Error(p.mime === 'application/pdf' || /^video/.test(p.mime) ? 'YA:fichier' : 'YA:piece_invalide'));
        };
        x.onerror = () => ko(new Error('Failed to fetch'));
        x.ontimeout = () => ko(new Error('Failed to fetch'));
        x.onabort = () => ko(new Error('annule'));
        x.send(p.blob);
        if (M.envoiImages) M.envoiImages.xhr.push(x);
      });
    }

    const prendreReponse = cid => { const o = M.reponses.get(cid); M.reponses.delete(cid); return o ? o.id : null; };
    async function envoyer(cid, ta) {
      const texte = ta.value.trim();
      const pieces = M.pieces.filter(p => p.etat === 'pret');
      if (M.pieces.some(p => p.etat === 'prep')) { Y.toast(t('Préparation du fichier en cours…')); return; }
      if (!texte && !pieces.length) return;
      if (texte.length > MAX) { Y.toast(t(ERREURS['YA:trop_long'])); return; }
      const m = { id: uuid(), conversation_id: cid, auteur_id: M.moi, type: pieces.length ? pieces[0].genre || 'image' : 'texte', contenu: texte, cree_le: new Date().toISOString(), _local: true, _etat: 'envoi', _cid: cid, reponse_a: prendreReponse(cid) };
      if (pieces.length) { m._pieces = pieces; m._apercus = pieces; m._progression = 0; }
      const fil = M.fils.get(cid) || { items: [], fin: true, charge: true };
      M.fils.set(cid, fil);
      fil.items.push(m);
      ta.value = ''; M.brouillons.delete(cid); M.pieces = [];
      ta.style.height = 'auto';
      dessinerFil(true);
      ta.focus();
      await transmettre(m);
    }
    async function transmettre(m) {
      const fil = M.fils.get(m._cid);
      try {
        let charge = [];
        if (m._pieces && m._pieces.length) {
          M.envoiImages = { xhr: [] };
          const { data: ses } = await M.sb.auth.getSession();
          if (ses && ses.session) M.jeton = ses.session.access_token;
          m._chemins = m._chemins || m._pieces.map(p => m._cid + '/' + m.id + '/' + uuid() + '.' + p.ext);
          const parts = m._pieces.map(() => 0);
          for (let i = 0; i < m._pieces.length; i++) {
            if (m._envoyees && m._envoyees[i]) { parts[i] = 1; continue; }
            await televerser(m._chemins[i], m._pieces[i], f => { parts[i] = f; m._progression = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100); const pr = document.querySelector('.msg-b[data-id="' + m.id + '"] progress'); if (pr) pr.value = m._progression; });
            (m._envoyees = m._envoyees || [])[i] = true; parts[i] = 1;
          }
          M.envoiImages = null;
          charge = m._pieces.map((p, i) => Object.assign({ chemin: m._chemins[i] }, { audio: { duree: p.duree, onde: p.onde }, video: { duree: p.duree, vignette: p.vignette || '', largeur: p.largeur, hauteur: p.hauteur }, fichier: { nom: p.nom } }[m.type] || { largeur: p.largeur, hauteur: p.hauteur }));
        }
        const { data, error } = await M.sb.rpc(m.reponse_a ? 'repondre_message' : m.transfere ? 'transferer_message' : 'envoyer_message', Object.assign({ p_id: m.id, p_conversation: m._cid, p_contenu: m.contenu, p_pieces: charge }, m.reponse_a ? { p_reponse: m.reponse_a } : {}));
        if (error) throw error;
        m._local = false; m._etat = null; m.cree_le = data.cree_le;
        if (m._pieces) m.message_pieces = m._pieces.map((p, i) => ({ chemin: m._chemins[i], mime: p.mime, largeur: p.largeur, hauteur: p.hauteur, duree: p.duree, onde: p.onde, nom: p.nom, taille: p.taille, vignette: p.vignette }));
        if (fil) integrer(fil, m);
        planifierListe();
      } catch (e) {
        M.envoiImages = null;
        m._etat = 'echec'; m._erreur = erreur(e);
      }
      if (estVue() && M.ouverte === m._cid) dessinerFil();
    }
    function renvoyer(m) { m._etat = 'envoi'; m._erreur = null; dessinerFil(); transmettre(m); }
    function abandonner(m) {
      const fil = M.fils.get(m._cid);
      if (fil) fil.items = fil.items.filter(x => x !== m);
      const deja = (m._chemins || []).filter((c, i) => m._envoyees && m._envoyees[i]);
      if (deja.length) M.sb.storage.from(BUCKET).remove(deja).then(() => {}, () => {});
      (m._pieces || []).forEach(p => { try { URL.revokeObjectURL(p.apercu); } catch (e) {} });
      dessinerFil();
    }

    async function dessinerInfos(box, cid) {
      const c = conv(cid); box.textContent = '';
      const tete = el('header', 'msg-infos-tete');
      tete.appendChild(el('h2', null, t('Informations')));
      const x = bouton('msg-btn-ic', t('Fermer'), 'x'); x.addEventListener('click', () => { M.infos = false; dessiner(); });
      tete.appendChild(x); box.appendChild(tete);
      if (!c) return;
      if (!M.membres.has(cid)) {
        const { data } = await M.sb.rpc('membres_conversation', { p_conversation: cid });
        M.membres.set(cid, new Map((data || []).map(m => [m.user_id, m])));
        if (!box.isConnected) return;
      }
      const membres = [...M.membres.get(cid).values()].filter(m => m.actif);
      const perso = bouton('btn btn--ghost msg-perso', '', 'reglages', t('Changer le fond et la couleur'));
      perso.addEventListener('click', () => preferences(cid));
      const loupe = bouton('btn btn--ghost msg-perso', '', 'loupe', t('Rechercher dans la conversation')); loupe.addEventListener('click', () => chercher(cid));
      if (c.type === 'direct') {
        const autre = membres.find(m => m.user_id !== M.moi);
        const fiche = el('div', 'msg-infos-fiche');
        fiche.appendChild(avatar(c.autre_nom, c.autre_photo, false, 'grand'));
        const n = el('b', null, c.autre_nom || t('Compte supprimé')); n.dir = 'auto'; fiche.appendChild(n);
        if (autre && !FLOTTANT) { const pr = el('a', 'btn btn--ghost msg-perso', t('Voir le profil')); pr.href = '#profil-' + autre.user_id; fiche.appendChild(pr); }
        box.appendChild(fiche); box.appendChild(loupe); box.appendChild(perso); box.appendChild(boutonSuppression(c));
        if (autre) {
          const { data } = await M.sb.from('blocages').select('bloque_id').eq('bloqueur_id', M.moi).eq('bloque_id', autre.user_id).maybeSingle();
          if (!box.isConnected) return;
          const b = el('button', 'btn btn--ghost msg-danger', t(data ? 'Débloquer ce compte' : 'Bloquer ce compte')); b.type = 'button';
          b.addEventListener('click', async () => {
            if (!data && !window.confirm(t('Bloquer ce compte ? Vous ne pourrez plus vous écrire, et il ne vous trouvera plus dans la recherche.'))) return;
            const r = data ? await M.sb.from('blocages').delete().eq('bloqueur_id', M.moi).eq('bloque_id', autre.user_id)
                           : await M.sb.from('blocages').insert({ bloqueur_id: M.moi, bloque_id: autre.user_id });
            if (r.error) { Y.toast(erreur(r.error)); return; }
            Y.toast(t(data ? 'Compte débloqué.' : 'Compte bloqué.'));
            await rafraichirListe(); dessinerFil();
          });
          box.appendChild(b);
        }
        return;
      }
      box.appendChild(loupe); box.appendChild(perso);
      const moiRole = c.role;
      const gerer = moiRole === 'proprietaire' || moiRole === 'admin';
      if (gerer) {
        const f = el('form', 'msg-infos-titre');
        const lab = el('label', 'msg-champ'); lab.appendChild(el('span', null, t('Nom du groupe')));
        const ti = el('input'); ti.maxLength = 60; ti.value = c.titre; ti.required = true; lab.appendChild(ti); f.appendChild(lab);
        const ok = el('button', 'btn btn--ghost btn--sm', t('Renommer')); ok.type = 'submit'; f.appendChild(ok);
        f.addEventListener('submit', async e => { e.preventDefault(); const { error } = await M.sb.rpc('renommer_groupe', { p_conversation: cid, p_titre: ti.value }); if (error) Y.toast(erreur(error)); else { await rafraichirListe(); dessinerFil(); } });
        box.appendChild(f);
      }
      box.appendChild(el('h3', null, membres.length + ' ' + t(membres.length > 1 ? 'membres' : 'membre')));
      if (gerer && membres.length < 50) {
        const lab = el('label', 'msg-champ'); lab.appendChild(el('span', 'msg-sr', t('Ajouter un membre')));
        const rc = el('input'); rc.type = 'search'; rc.placeholder = t('Ajouter un membre…'); rc.autocomplete = 'off'; lab.appendChild(rc); box.appendChild(lab);
        const res = el('ul', 'msg-choix'); res.hidden = true; box.appendChild(res);
        brancherRecherche(rc, res, async u => {
          const { error } = await M.sb.rpc('ajouter_membres', { p_conversation: cid, p_membres: [u.id] });
          if (error) { Y.toast(erreur(error)); return; }
          M.membres.delete(cid); await rafraichirListe(); dessinerFil();
        }, () => membres.map(m => m.user_id), true);
      }
      const ul = el('ul', 'msg-membres');
      const ROLES = { proprietaire: 'Propriétaire', admin: 'Administrateur' };
      membres.forEach(m => {
        const li = el('li');
        li.appendChild(avatar(m.nom, m.photo));
        const s = el('span', 'msg-membre-nom'); const n = el('b', null, m.user_id === M.moi ? m.nom + ' (' + t('vous') + ')' : m.nom); n.dir = 'auto'; s.appendChild(n);
        if (ROLES[m.role]) s.appendChild(el('em', null, t(ROLES[m.role])));
        li.appendChild(s);
        if (m.user_id !== M.moi && m.role !== 'proprietaire') {
          if (moiRole === 'proprietaire') {
            const r = el('button', 'msg-lien-btn', t(m.role === 'admin' ? 'Retirer admin' : 'Nommer admin')); r.type = 'button';
            r.addEventListener('click', async () => { const { error } = await M.sb.rpc('changer_role', { p_conversation: cid, p_membre: m.user_id, p_role: m.role === 'admin' ? 'membre' : 'admin' }); if (error) Y.toast(erreur(error)); else { M.membres.delete(cid); dessinerFil(); } });
            li.appendChild(r);
          }
          if (gerer && (m.role === 'membre' || moiRole === 'proprietaire')) {
            const r = el('button', 'msg-lien-btn danger', t('Retirer')); r.type = 'button';
            r.addEventListener('click', async () => {
              if (!window.confirm(t('Retirer ce membre du groupe ?'))) return;
              const { error } = await M.sb.rpc('retirer_membre', { p_conversation: cid, p_membre: m.user_id });
              if (error) Y.toast(erreur(error)); else { M.membres.delete(cid); await rafraichirListe(); dessinerFil(); }
            });
            li.appendChild(r);
          }
        }
        ul.appendChild(li);
      });
      box.appendChild(ul);
      box.appendChild(boutonSuppression(c));
      const q = el('button', 'btn btn--ghost msg-danger', t('Quitter le groupe')); q.type = 'button';
      q.addEventListener('click', async () => {
        if (!window.confirm(t('Quitter ce groupe ? Vous n’aurez plus accès à ses messages.'))) return;
        const { error } = await M.sb.rpc('quitter_groupe', { p_conversation: cid });
        if (error) { Y.toast(erreur(error)); return; }
        M.fils.delete(cid); M.membres.delete(cid); M.infos = false;
        await rafraichirListe(); location.hash = 'messages';
      });
      box.appendChild(q);
    }

    window.addEventListener('hashchange', () => { if (!/^#messages(-|$)/.test(location.hash)) { M.ouverte = null; M.groupe = null; fermerMenu(); annulerVocal(); arreterLecture(); } document.querySelectorAll('dialog.msg-visio[open], dialog.msg-dialogue[open]').forEach(d => d.close()); });
    const lancer = () => { if (!M.demarre) demarrer(); };
    if (document.readyState === 'complete') setTimeout(lancer, 1500);
    else window.addEventListener('load', () => setTimeout(lancer, 1500));
    document.addEventListener('ya-compte', lancer);
  });
})();
