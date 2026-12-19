/* =====================================================================
   YOUSFI ADMIN — application d'administration de Yousfi Academy

   Sécurité : connexion avec le compte Yousfi Academy du fondateur (e-mail + mot de passe).
   Seul un compte qui a le rôle « admin » dans la base peut entrer et modifier les contenus :
   ce sont les règles de sécurité (RLS) de la base Supabase qui l'imposent, pas cette page.

   Fonctionnement :
   1. À la connexion, l'application lit tous les contenus dans la base (js/ya-supabase.js).
   2. Les modifications se font sur une copie, dans le navigateur.
   3. « Publier » envoie les fichiers (images → stockage public « medias », fiches PDF →
      stockage privé « fiches ») puis enregistre seulement ce qui a changé dans la base.
      Le site et l'application les affichent au prochain chargement.
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  Réglages                                                            */
  /* ------------------------------------------------------------------ */
  const SITE = 'https://waladmr.github.io/wala-s_portfolio/';
  const TAILLE_MAX = 20 * 1024 * 1024;           // fiches PDF : 20 Mo, images : 10 Mo (limites du stockage)

  const $ = id => document.getElementById(id);
  const etat = {
    sb: null, login: '',
    base: null,          // { A } : version publiée (lue dans la base)
    A: null,             // copie de travail
    fichiers: new Map(), // chemin provisoire → Blob en attente d'envoi
    section: 'accueil', filtre: ''
  };

  /* ------------------------------------------------------------------ */
  /*  Encodage, petits outils                                             */
  /* ------------------------------------------------------------------ */
  function octetsVersBase64(o) { let s = ''; for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000)); return btoa(s); }
  const texteVersBase64 = t => octetsVersBase64(new TextEncoder().encode(t));
  function base64VersTexte(b) { const x = atob(b), o = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) o[i] = x.charCodeAt(i); return new TextDecoder().decode(o); }
  const blobVersBase64 = async b => octetsVersBase64(new Uint8Array(await b.arrayBuffer()));
  const taille = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  const copie = o => JSON.parse(JSON.stringify(o));
  const echap = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slug = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const ext = nom => (/\.([a-z0-9]+)$/i.exec(nom) || [, 'bin'])[1].toLowerCase();
  const obtenir = (o, chemin) => chemin.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
  function definir(o, chemin, v) { const k = chemin.split('.'); const fin = k.pop(); let x = o; for (const c of k) { if (x[c] == null || typeof x[c] !== 'object') x[c] = {}; x = x[c]; } x[fin] = v; }
  function idYoutube(l) { const m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/.exec(l || '') || /^([A-Za-z0-9_-]{11})$/.exec((l || '').trim()); return m ? m[1] : ''; }
  function toast(t, ms = 3500) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, ms); }
  /** URL d'aperçu : fichier en attente (blob) ou fichier déjà publié sur le site. */
  function urlFichier(chemin) {
    if (!chemin) return '';
    if (etat.fichiers.has(chemin)) { const b = etat.fichiers.get(chemin); return b._url || (b._url = URL.createObjectURL(b)); }
    if (chemin.startsWith('supabase://')) return '';          // fiche privée : pas d'aperçu direct
    return /^https?:/.test(chemin) ? chemin : SITE + chemin;
  }

  /* ------------------------------------------------------------------ */
  /*  Schémas : chaque section décrit ses champs                          */
  /* ------------------------------------------------------------------ */
  const NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé'];
  const optCategories = () => etat.A.categories.map(c => [c.id, c.titre]);
  const optPlaylists = () => [['', '— Hors formation —']].concat(etat.A.playlists.map(p => [p.id, p.titre]));
  const optNotes = () => [['', '— Aucune —']].concat(etat.A.notes.map(n => [n.id, n.titre]));
  const optDocuments = () => [['', '— Aucun —']].concat(etat.A.documents.map(d => [d.id, d.titre]));
  /** Dossier d'une formation : celui de ses vidéos existantes, sinon videos/<formation>/ */
  function dossierVideos(playlist) {
    const v = etat.A.videos.find(x => x.playlist === playlist && /^videos\/.+\//.test(x.video || ''));
    return v ? v.video.slice(0, v.video.lastIndexOf('/') + 1) : 'videos/' + (playlist || 'divers') + '/';
  }

  const SECTIONS = {
    videos: {
      titre: 'Vidéos', icone: '▶', cle: 'videos', singulier: 'une vidéo',
      resume: v => [v.niveau, v.duree, v.video ? 'MP4' : v.youtube ? 'YouTube' : 'bientôt disponible', (v.quiz || []).length ? (v.quiz || []).length + ' question(s)' : 'pas de quiz'].filter(Boolean).join(' · '),
      vignette: v => v.miniature ? `<img class="vignette" src="${echap(urlFichier(v.miniature))}" alt="" loading="lazy">` : (v.youtube ? `<img class="vignette" src="https://i.ytimg.com/vi/${echap(v.youtube)}/mqdefault.jpg" alt="" loading="lazy">` : '<span class="vignette">▶</span>'),
      groupe: v => v.playlist || '',
      nomGroupe: id => (etat.A.playlists.find(p => p.id === id) || { titre: 'Hors formation' }).titre,
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id', aide: 'Sert dans l’adresse de la vidéo. Créé à partir du titre, non modifiable ensuite.' },
        { cle: 'playlist', label: 'Formation', type: 'select', options: optPlaylists },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories, demi: true },
        { cle: 'niveau', label: 'Niveau', type: 'select', options: () => NIVEAUX.map(n => [n, n]), demi: true },
        { cle: 'video', label: 'Fichier vidéo (MP4)', type: 'video', aide: '95 Mo maximum. La durée et la miniature sont calculées automatiquement.' },
        { cle: 'youtube', label: 'Ou lien YouTube', type: 'youtube', aide: 'Laisser vide si la vidéo est un fichier MP4.' },
        { cle: 'duree', label: 'Durée (m:ss)', type: 'text', demi: true },
        { cle: 'miniature', label: 'Miniature', type: 'image', aide: 'Facultatif : remplace l’image tirée de la vidéo.', chemin: (v, e) => dossierVideos(v.playlist) + v.id + '.' + e },
        { cle: 'description', label: 'Description', type: 'textarea' },
        { cle: 'note', label: 'Note de cours liée', type: 'select', options: optNotes, demi: true, facultatif: true },
        { cle: 'document', label: 'Fiche PDF liée', type: 'select', options: optDocuments, demi: true, facultatif: true },
        { cle: 'quiz', label: 'Quiz après la vidéo', type: 'objets', nomElement: 'Question', aide: 'L’étudiant y répond après avoir regardé au moins 80 % de la vidéo ; la leçon suivante s’ouvre ensuite. Les réponses sont mélangées à l’affichage.', champs: [
          { cle: 'q', label: 'Question', type: 'textarea' },
          { cle: 'choix', label: 'Réponses proposées', type: 'liste' },
          { cle: 'bonne', label: 'Numéro de la bonne réponse (1 = la première)', type: 'bonne' },
          { cle: 'explication', label: 'Explication', type: 'textarea' }
        ], nouveau: () => ({ q: '', choix: ['', ''], bonne: 0, explication: '' }) }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', playlist: etat.filtre || '', niveau: 'Intermédiaire', duree: '', youtube: '', video: '', miniature: '', description: '', quiz: [] }),
      avantEnregistrer: v => {
        const p = etat.A.playlists.find(x => x.id === v.playlist);
        if (p && !v._categorieTouchee) v.categorie = p.categorie;
      }
    },
    playlists: {
      titre: 'Formations', icone: '☰', cle: 'playlists', singulier: 'une formation',
      resume: p => (etat.A.categories.find(c => c.id === p.categorie) || {}).titre + ' · ' + etat.A.videos.filter(v => v.playlist === p.id).length + ' vidéo(s)',
      vignette: p => `<span class="vignette">☰</span>`,
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories },
        { cle: 'annee', label: 'Année du cycle ingénieur', type: 'annee', demi: true },
        { cle: 'module', label: 'Code du module (ex. GM12-21)', type: 'text', demi: true },
        { cle: 'description', label: 'Description', type: 'textarea' },
        { cle: 'objectifs', label: 'Objectifs (ce que l’élève saura faire)', type: 'liste' }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', annee: 1, module: '', description: '', objectifs: [] }),
      references: p => etat.A.videos.filter(v => v.playlist === p.id).map(v => 'la vidéo « ' + v.titre + ' »')
    },
    reels: {
      titre: 'Reels', icone: '▮', cle: 'reels', singulier: 'un reel',
      resume: r => [r.date, r.duree, r.video ? 'MP4' : r.youtube ? 'YouTube Shorts' : 'sans vidéo'].filter(Boolean).join(' · '),
      vignette: r => r.miniature ? `<img class="vignette" src="${echap(urlFichier(r.miniature))}" alt="" loading="lazy">` : (r.youtube ? `<img class="vignette" src="https://i.ytimg.com/vi/${echap(r.youtube)}/hqdefault.jpg" alt="" loading="lazy">` : '<span class="vignette">▮</span>'),
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id', aide: 'Sert dans l’adresse du reel. Créé à partir du titre.' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: () => [['', '— Aucun thème —']].concat(optCategories()), demi: true },
        { cle: 'date', label: 'Date de publication', type: 'date', demi: true },
        { cle: 'video', label: 'Fichier vidéo verticale (MP4, format 9:16)', type: 'video', portrait: true, dossier: 'videos/reels/', aide: '95 Mo maximum. Idéalement moins d’une minute.' },
        { cle: 'youtube', label: 'Ou lien YouTube Shorts', type: 'youtube', aide: 'Laisser vide si le reel est un fichier MP4.' },
        { cle: 'duree', label: 'Durée (m:ss)', type: 'text', demi: true },
        { cle: 'miniature', label: 'Miniature', type: 'image', aide: 'Facultatif : remplace l’image tirée de la vidéo.', chemin: (r, e) => 'videos/reels/' + r.id + '.' + e },
        { cle: 'description', label: 'Légende', type: 'textarea' }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: '', date: new Date().toISOString().slice(0, 10), duree: '', youtube: '', video: '', miniature: '', description: '' })
    },
    categories: {
      titre: 'Thèmes', icone: '◆', cle: 'categories', singulier: 'un thème',
      resume: c => etat.A.videos.filter(v => v.categorie === c.id).length + ' vidéo(s) · ' + etat.A.documents.filter(d => d.categorie === c.id).length + ' fiche(s)',
      vignette: c => `<span class="pastille" style="background:${echap(c.couleur)}">${echap(c.icone)}</span>`,
      champs: [
        { cle: 'titre', label: 'Nom', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'icone', label: 'Icône (1 à 3 caractères)', type: 'text', demi: true },
        { cle: 'couleur', label: 'Couleur', type: 'color', demi: true }
      ],
      nouveau: () => ({ id: '', titre: '', icone: '★', couleur: '#4D8EFF' }),
      references: c => [].concat(
        etat.A.playlists.filter(x => x.categorie === c.id).map(x => 'la formation « ' + x.titre + ' »'),
        etat.A.videos.filter(x => x.categorie === c.id).map(x => 'la vidéo « ' + x.titre + ' »'),
        etat.A.documents.filter(x => x.categorie === c.id).map(x => 'la fiche « ' + x.titre + ' »'),
        etat.A.notes.filter(x => x.categorie === c.id).map(x => 'la note « ' + x.titre + ' »'),
        (etat.A.reels || []).filter(x => x.categorie === c.id).map(x => 'le reel « ' + x.titre + ' »'))
    },
    documents: {
      titre: 'Fiches PDF', icone: '▤', cle: 'documents', singulier: 'une fiche',
      resume: d => (etat.A.categories.find(c => c.id === d.categorie) || {}).titre + ' · ' + (d.pages || '?') + ' page(s)',
      vignette: () => '<span class="vignette">PDF</span>',
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories, demi: true },
        { cle: 'pages', label: 'Nombre de pages', type: 'number', demi: true },
        { cle: 'fichier', label: 'Fichier PDF', type: 'fichier', accept: 'application/pdf', requis: true, chemin: (d, e) => 'documents/fiches/' + d.id + '.' + e },
        { cle: 'description', label: 'Description', type: 'textarea' }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', fichier: '', pages: 1, description: '' }),
      references: d => etat.A.videos.filter(v => v.document === d.id).map(v => 'la vidéo « ' + v.titre + ' »')
    },
    notes: {
      titre: 'Notes et quiz', icone: '✎', cle: 'notes', singulier: 'une note',
      resume: n => (n.lecture || '?') + ' min de lecture · ' + (n.quiz || []).length + ' question(s)',
      vignette: () => '<span class="vignette">✎</span>',
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories, demi: true },
        { cle: 'lecture', label: 'Temps de lecture (min)', type: 'number', demi: true },
        { cle: 'resume', label: 'Résumé', type: 'textarea' },
        { cle: 'html', label: 'Contenu (HTML)', type: 'code', aide: 'Balises utiles : <h3>titre</h3>, <p>texte</p>, <div class="f">formule</div>, <div class="ex">exemple</div>, <table>…' },
        { cle: 'quiz', label: 'Quiz', type: 'objets', nomElement: 'Question', champs: [
          { cle: 'q', label: 'Question', type: 'textarea' },
          { cle: 'choix', label: 'Réponses proposées', type: 'liste' },
          { cle: 'bonne', label: 'Numéro de la bonne réponse (1 = la première)', type: 'bonne' },
          { cle: 'explication', label: 'Explication', type: 'textarea' }
        ], nouveau: () => ({ q: '', choix: ['', ''], bonne: 0, explication: '' }) }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', lecture: 5, resume: '', quiz: [], html: '\n<h3>1. Titre</h3>\n<p>Texte.</p>' }),
      references: n => etat.A.videos.filter(v => v.note === n.id).map(v => 'la vidéo « ' + v.titre + ' »')
    }
  };

  const REGLAGES = [
    { groupe: 'Fondateur (accueil et pages de formation)' },
    { cle: 'config.formateur.nom', label: 'Nom', type: 'text', demi: true },
    { cle: 'config.formateur.titre', label: 'Titre', type: 'text', demi: true },
    { cle: 'config.formateur.photo', label: 'Photo', type: 'image', chemin: (o, e) => 'assets/images/admin/formateur-' + Date.now().toString(36) + '.' + e },
    { cle: 'config.formateur.bio', label: 'Présentation', type: 'textarea' },
    { cle: 'config.formateur.points', label: 'Points forts', type: 'liste' },
    { cle: 'config.formateur.lien', label: 'Portfolio (adresse)', type: 'text' },
    { cle: 'config.formateur.localisation', label: 'Ville, pays', type: 'text', demi: true },
    { cle: 'config.formateur.email', label: 'E-mail de contact', type: 'text', demi: true },
    { cle: 'config.formateur.telephone', label: 'Téléphone', type: 'text', demi: true },
    { cle: 'config.formateur.linkedin', label: 'LinkedIn (adresse du profil)', type: 'text', demi: true },
    { cle: 'config.formateur.github', label: 'GitHub', type: 'text', demi: true },
    { cle: 'config.formateur.youtube', label: 'YouTube (chaîne)', type: 'text', demi: true },
    { cle: 'config.formateur.instagram', label: 'Instagram', type: 'text', demi: true },
    { cle: 'config.formateur.facebook', label: 'Facebook', type: 'text', demi: true },
    { groupe: 'Professeur IA' },
    { cle: 'config.ia.endpoint', label: 'Adresse du serveur IA', type: 'text', aide: 'Vide = recherche dans les cours sans serveur. Voir serveur/professeur-ia-worker.js.' }
  ];

  /* ------------------------------------------------------------------ */
  /*  Construction des champs de formulaire                               */
  /* ------------------------------------------------------------------ */
  /** Crée un champ ; renvoie { el, lire() } où lire() rend la valeur (ou lève une erreur). */
  function champ(def, valeur, ctx) {
    const box = document.createElement('div'); box.className = 'champ';
    const lib = `<label>${echap(def.label)}${def.aide ? ` <span class="aide-champ">— ${echap(def.aide)}</span>` : ''}</label>`;
    const t = def.type;

    if (t === 'text' || t === 'id' || t === 'youtube' || t === 'number' || t === 'date' || t === 'color') {
      const type = t === 'number' ? 'number' : t === 'date' ? 'date' : t === 'color' ? 'color' : 'text';
      box.innerHTML = lib + `<input type="${type}">`;
      const i = box.querySelector('input');
      i.value = valeur == null ? '' : (t === 'youtube' && valeur ? 'https://youtu.be/' + valeur : valeur);
      if (def.min != null) i.min = def.min; if (def.max != null) i.max = def.max;
      if (t === 'id') { if (!ctx.nouveau) i.disabled = true; else i.placeholder = 'automatique'; }
      return { el: box, input: i, lire: () => {
        const v = i.value.trim();
        if (t === 'number') return v === '' ? 0 : Number(v);
        if (t === 'youtube') { if (v && !idYoutube(v)) throw new Error('Lien YouTube non reconnu'); return idYoutube(v); }
        if (t === 'id') return slug(v);
        return v;
      } };
    }
    if (t === 'textarea' || t === 'code') {
      box.innerHTML = lib + `<textarea rows="${t === 'code' ? 12 : 3}" class="${t === 'code' ? 'code' : ''}" spellcheck="${t !== 'code'}"></textarea>`;
      const a = box.querySelector('textarea'); a.value = valeur || '';
      return { el: box, lire: () => t === 'code' ? a.value : a.value.trim() };
    }
    if (t === 'select') {
      box.innerHTML = lib + '<select></select>';
      const s = box.querySelector('select');
      s.innerHTML = def.options().map(([v, l]) => `<option value="${echap(v)}">${echap(l)}</option>`).join('');
      s.value = valeur == null ? '' : valeur;
      if (s.value !== String(valeur == null ? '' : valeur) && valeur) s.insertAdjacentHTML('beforeend', `<option value="${echap(valeur)}" selected>${echap(valeur)}</option>`);
      return { el: box, input: s, lire: () => s.value };
    }
    if (t === 'annee') {
      box.innerHTML = lib + '<select><option value="1">1re année</option><option value="2">2e année</option><option value="3">3e année</option><option value="0">Sans année</option></select>';
      const s = box.querySelector('select'); s.value = String(valeur || 0);
      return { el: box, lire: () => Number(s.value) };
    }
    if (t === 'bonne') {
      box.innerHTML = lib + '<input type="number" min="1">';
      const i = box.querySelector('input'); i.value = (valeur || 0) + 1;
      return { el: box, lire: () => Math.max(0, (parseInt(i.value, 10) || 1) - 1) };
    }
    if (t === 'liste') {
      box.innerHTML = lib + '<div class="liste-champ"></div><div><button type="button" class="btn btn-petit">＋ Ajouter</button></div>';
      const zone = box.querySelector('.liste-champ');
      const ajouter = v => {
        const l = document.createElement('div'); l.className = 'ligne';
        l.innerHTML = '<input type="text"><button type="button" class="icone-btn" title="Monter">↑</button><button type="button" class="icone-btn" title="Retirer">✕</button>';
        l.querySelector('input').value = v || '';
        l.querySelectorAll('button')[0].onclick = () => { if (l.previousElementSibling) zone.insertBefore(l, l.previousElementSibling); };
        l.querySelectorAll('button')[1].onclick = () => l.remove();
        zone.appendChild(l);
      };
      (valeur || []).forEach(ajouter);
      box.querySelector('.btn').onclick = () => ajouter('');
      return { el: box, lire: () => [...zone.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean) };
    }
    if (t === 'objets') {
      box.innerHTML = lib + '<div class="pile zone"></div><div><button type="button" class="btn btn-petit">＋ Ajouter ' + echap((def.nomElement || 'élément').toLowerCase()) + '</button></div>';
      const zone = box.querySelector('.zone'), elements = [];
      const ajouter = obj => {
        const s = document.createElement('div'); s.className = 'sous-objet';
        s.innerHTML = '<div class="sous-entete"><span></span><button type="button" class="icone-btn" title="Monter">↑</button><button type="button" class="icone-btn" title="Retirer">✕</button></div>';
        const lecteurs = def.champs.map(d => { const c = champ(d, obj[d.cle], ctx); s.appendChild(c.el); return [d.cle, c]; });
        const e = { s, lire: () => Object.fromEntries(lecteurs.map(([k, c]) => [k, c.lire()])) };
        s.querySelectorAll('.sous-entete button')[0].onclick = () => { const i = elements.indexOf(e); if (i > 0) { elements.splice(i, 1); elements.splice(i - 1, 0, e); zone.insertBefore(s, elements[i].s); numeroter(); } };
        s.querySelectorAll('.sous-entete button')[1].onclick = () => { elements.splice(elements.indexOf(e), 1); s.remove(); numeroter(); };
        elements.push(e); zone.appendChild(s); numeroter();
      };
      const numeroter = () => elements.forEach((e, i) => e.s.querySelector('.sous-entete span').textContent = (def.nomElement || 'Élément') + ' ' + (i + 1));
      (valeur || []).forEach(ajouter);
      box.querySelector(':scope > div:last-child .btn').onclick = () => ajouter(def.nouveau());
      return { el: box, lire: () => elements.map(e => e.lire()) };
    }
    if (t === 'fichier' || t === 'image') {
      const accept = def.accept || 'image/jpeg,image/png,image/webp';
      box.innerHTML = lib + `<div class="fichier"><span class="actuel"></span><input type="file" accept="${accept}"><span class="nouveau" hidden></span></div>`;
      const act = box.querySelector('.actuel'), inp = box.querySelector('input'), nv = box.querySelector('.nouveau');
      act.innerHTML = valeur ? (t === 'image' ? `<img class="apercu" src="${echap(urlFichier(valeur))}" alt=""><br>` : '') + 'Actuel : ' + echap(valeur) : 'Aucun fichier';
      let choisi = null;
      inp.onchange = () => {
        choisi = inp.files[0] || null;
        if (choisi && choisi.size > TAILLE_MAX) { alert('Fichier trop lourd (' + taille(choisi.size) + ') : 20 Mo maximum.'); inp.value = ''; choisi = null; }
        nv.hidden = !choisi; if (choisi) nv.textContent = '✓ ' + choisi.name + ' (' + taille(choisi.size) + ') sera envoyé à la publication';
      };
      return { el: box, fichier: () => choisi, lire: () => valeur || '' };
    }
    if (t === 'video') {
      // Les nouvelles vidéos se publient par YouTube (champ ci-dessous) : le stockage de la base est réservé aux images et aux fiches.
      box.innerHTML = lib + `<p class="aide-champ">${valeur ? 'Fichier actuel : ' + echap(valeur) + ' (conservé).' : 'Publiez la vidéo sur YouTube, puis collez son lien dans le champ suivant.'}</p>`;
      return { el: box, lire: () => valeur || '' };
    }
    throw new Error('Type de champ inconnu : ' + t);
  }

  /** Construit un formulaire dans « parent » ; renvoie { champs: {cle: lecteur} }. */
  function formulaire(parent, defs, obj, nouveau) {
    const ctx = { champs: {}, nouveau };
    let rangee = null;
    for (const d of defs) {
      if (d.groupe) { const h = document.createElement('h3'); h.textContent = d.groupe; h.style.margin = '18px 0 0'; parent.appendChild(h); rangee = null; continue; }
      const c = champ(d, obtenir(obj, d.cle), ctx);
      ctx.champs[d.cle] = c; c.def = d;
      if (d.demi) {
        if (!rangee || rangee.children.length >= 2) { rangee = document.createElement('div'); rangee.className = 'deux'; parent.appendChild(rangee); }
        rangee.appendChild(c.el);
      } else { rangee = null; parent.appendChild(c.el); }
    }
    return ctx;
  }

  /** Lit le formulaire et range les nouveaux fichiers en attente d'envoi. */
  async function appliquerFormulaire(ctx, cible, avant) {
    for (const [cle, c] of Object.entries(ctx.champs)) definir(cible, cle, c.lire());
    if (avant) avant(cible);
    for (const [cle, c] of Object.entries(ctx.champs)) {
      const d = c.def;
      if (d.type === 'video') continue;          // vidéos : par YouTube
      if (d.type === 'fichier' || d.type === 'image') {
        const f = c.fichier();
        if (f) { const chemin = d.chemin(cible, ext(f.name)); etat.fichiers.set(chemin, f); definir(cible, cle, chemin); }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Fenêtre d'édition d'un élément                                      */
  /* ------------------------------------------------------------------ */
  function editer(nomSection, index) {
    const S = SECTIONS[nomSection], liste = etat.A[S.cle], nouveau = index == null;
    const obj = nouveau ? S.nouveau() : copie(liste[index]);
    $('fenetreTitre').textContent = nouveau ? 'Ajouter ' + S.singulier : 'Modifier ' + S.singulier;
    const corps = $('fenetreCorps'); corps.innerHTML = ''; $('fenetreErreur').textContent = '';
    const defs = S.sansId ? S.champs : S.champs;
    const ctx = formulaire(corps, defs, obj, nouveau);
    if (ctx.champs.categorie) ctx.champs.categorie.input.addEventListener('change', () => obj._categorieTouchee = true);
    $('voile').hidden = false;
    corps.querySelector('input, textarea, select')?.focus();

    $('fenetre').onsubmit = async e => {
      e.preventDefault();
      try {
        const cible = copie(obj);
        await appliquerFormulaire(ctx, cible, x => {
          if (!S.sansId) {
            if (nouveau && !x.id) x.id = slug(x.titre);
            if (!x.id) throw new Error('Identifiant manquant');
            if (liste.some((y, i) => y.id === x.id && i !== index)) throw new Error('L’identifiant « ' + x.id + ' » existe déjà');
          }
          for (const d of S.champs) if (d.requis && !obtenir(x, d.cle) && !(ctx.champs[d.cle] && ctx.champs[d.cle].fichier && ctx.champs[d.cle].fichier())) throw new Error('Champ obligatoire : ' + d.label);
          if (S.avantEnregistrer) S.avantEnregistrer(x);
        });
        delete cible._categorieTouchee;
        // garder les champs inconnus de l'élément d'origine (ex. champs ajoutés à la main)
        const final = nouveau ? cible : Object.assign(copie(liste[index]), cible);
        Object.keys(final).forEach(k => { if (S.champs.some(d => d.cle === k && d.facultatif) && final[k] === '') delete final[k]; });
        if (nouveau) liste.push(final); else liste[index] = final;
        fermerFenetre(); majEtat(); afficher();
        toast(nouveau ? 'Ajouté. Pensez à publier.' : 'Modifié. Pensez à publier.');
      } catch (err) { $('fenetreErreur').textContent = err.message; }
    };
  }
  function fermerFenetre() { $('voile').hidden = true; $('fenetreCorps').innerHTML = ''; }

  function supprimer(nomSection, index) {
    const S = SECTIONS[nomSection], el = etat.A[S.cle][index];
    const refs = S.references ? S.references(el) : [];
    if (refs.length) { alert('Impossible de supprimer : utilisé par ' + refs.slice(0, 5).join(', ') + (refs.length > 5 ? '…' : '') + '.\nModifiez ou supprimez d’abord ces éléments.'); return; }
    if (!confirm('Supprimer « ' + (el.titre || el.nom) + ' » ?\nLa suppression sera effective à la publication.')) return;
    etat.A[S.cle].splice(index, 1); majEtat(); afficher();
  }
  function deplacer(nomSection, index, sens) {
    const S = SECTIONS[nomSection], l = etat.A[S.cle];
    // dans une liste groupée (vidéos par formation), échanger avec le voisin du même groupe
    let j = index + sens;
    if (S.groupe) { const g = S.groupe(l[index]); while (j >= 0 && j < l.length && S.groupe(l[j]) !== g) j += sens; }
    if (j < 0 || j >= l.length) return;
    [l[index], l[j]] = [l[j], l[index]]; majEtat(); afficher();
  }

  /* ------------------------------------------------------------------ */
  /*  Affichage des sections                                              */
  /* ------------------------------------------------------------------ */
  const MENU = [
    ['accueil', '⌂', 'Tableau de bord'],
    ['Contenu'],
    ['videos'], ['playlists'], ['documents'], ['notes'],
    ['Mechanical Hub'],
    ['reels'],
    ['Organisation'],
    ['categories'],
    ['Paramètres'],
    ['reglages', '⚙', 'Réglages et application']
  ];
  function afficherMenu() {
    $('menu').innerHTML = MENU.map(m => {
      if (m.length === 1 && !SECTIONS[m[0]]) return `<div class="titre-groupe">${echap(m[0])}</div>`;
      const [id, ic, ti] = SECTIONS[m[0]] ? [m[0], SECTIONS[m[0]].icone, SECTIONS[m[0]].titre] : m;
      const n = SECTIONS[id] ? etat.A[SECTIONS[id].cle].length : '';
      return `<button type="button" data-section="${id}" class="${etat.section === id ? 'actif' : ''}"><span>${ic}</span>${echap(ti)}<span class="compteur">${n}</span></button>`;
    }).join('');
  }

  function afficher() {
    afficherMenu();
    const c = $('contenu');
    if (etat.section === 'accueil') return afficherAccueil(c);
    if (etat.section === 'reglages') return afficherReglages(c);
    const S = SECTIONS[etat.section], l = etat.A[S.cle], base = etat.base.A[S.cle] || [];
    const filtreHtml = etat.section === 'videos'
      ? `<select id="filtre"><option value="__tout__">Toutes les formations</option>${optPlaylists().map(([v, t]) => `<option value="${echap(v)}" ${etat.filtre === v ? 'selected' : ''}>${echap(t)}</option>`).join('')}</select>` : '';
    c.innerHTML = `<div class="entete"><h1>${S.icone} ${echap(S.titre)}</h1><div class="droite">${filtreHtml}<button type="button" class="btn btn-principal" id="ajouter">＋ Ajouter</button></div></div><div class="liste" id="liste"></div>`;
    const vus = l.map((x, i) => [x, i]).filter(([x]) => etat.section !== 'videos' || etat.filtre === '__tout__' || (x.playlist || '') === etat.filtre);
    let html = '', groupe = null;
    for (const [x, i] of vus) {
      if (S.groupe && etat.filtre === '__tout__' && S.groupe(x) !== groupe) { groupe = S.groupe(x); html += `<div class="groupe-titre">${echap(S.nomGroupe(groupe))}</div>`; }
      const orig = base.find(b => S.sansId ? JSON.stringify(b) === JSON.stringify(x) : b.id === x.id);
      const etiquette = !orig ? ' <span class="modifie">nouveau</span>' : JSON.stringify(orig) !== JSON.stringify(x) ? ' <span class="modifie">modifié</span>' : '';
      html += `<div class="item">${S.vignette(x)}<div><b>${echap(S.titreElement ? S.titreElement(x) : x.titre)}${etiquette}</b><small>${echap(S.resume(x))}</small></div>
        <div class="actions"><button type="button" class="icone-btn" data-monter="${i}" title="Monter">↑</button><button type="button" class="icone-btn" data-descendre="${i}" title="Descendre">↓</button>
        <button type="button" class="btn btn-petit" data-editer="${i}">Modifier</button><button type="button" class="btn btn-petit btn-danger" data-supprimer="${i}">Supprimer</button></div></div>`;
    }
    $('liste').innerHTML = html || `<div class="vide-liste">Rien pour l’instant. Cliquez sur « Ajouter ».</div>`;
    $('ajouter').onclick = () => editer(etat.section, null);
    if ($('filtre')) $('filtre').onchange = e => { etat.filtre = e.target.value; afficher(); };
  }

  async function afficherAccueil(c) {
    const A = etat.A;
    const tuile = (s, n, t) => `<button type="button" class="tuile" data-section="${s}"><b>${n}</b><span>${t}</span></button>`;
    const aMigrer = A.documents.filter(d => /^documents\//.test(d.fichier || ''));
    c.innerHTML = `<div class="entete"><h1>Bonjour ${echap(etat.login)} 👋</h1></div>
      <div class="tuiles">${tuile('videos', A.videos.length, 'vidéos')}${tuile('playlists', A.playlists.length, 'formations')}${tuile('documents', A.documents.length, 'fiches PDF')}${tuile('reels', (A.reels || []).length, 'reels')}${tuile('notes', A.notes.length, 'notes de cours')}${tuile('notes', A.notes.reduce((n, x) => n + (x.quiz || []).length, 0), 'questions de quiz')}</div>
      ${aMigrer.length ? `<div class="carte"><h2>Fiches PDF à protéger</h2>
        <p>${aMigrer.length} fiche(s) sont encore publiques sur GitHub. Ce bouton les copie dans le stockage privé : seuls les étudiants connectés pourront les ouvrir.</p>
        <button type="button" class="btn btn-principal" id="migrerFiches">Protéger les ${aMigrer.length} fiches</button><ol class="journal" id="journalFiches"></ol></div>` : ''}
      <div class="carte"><h2>Envoyer une notification à tous les étudiants</h2>
        <p>Elle apparaît dans la cloche de l’Académie, en alerte à l’ouverture, et en notification sur les téléphones qui ont l’application.</p>
        <form id="formAnnonce" class="pile">
          <label>Titre <input name="titre" maxlength="120" required placeholder="Ex. : Nouveau cours de thermique lundi !"></label>
          <label>Message (facultatif) <textarea name="texte" maxlength="1000" rows="3"></textarea></label>
          <label>En touchant la notification, ouvrir
            <select name="lien"><option value="">— rien —</option><option value="#accueil">l’accueil</option><option value="#playlists">les formations</option><option value="#reels">les reels</option><option value="#classement">le classement</option><option value="autre">une autre adresse (https://…)</option></select></label>
          <input name="autre" type="url" placeholder="https://…" hidden>
          <button class="btn btn-principal" type="submit">Envoyer la notification</button><p class="erreur" id="erreurAnnonce" hidden></p>
        </form>
        <ul class="historique" id="listeAnnonces"></ul></div>
      <div class="carte"><h2>Certificats délivrés</h2>
        <p>Chaque certificat a un numéro unique et un QR code. N’importe qui peut le vérifier sur <a href="${SITE}verifier.html" target="_blank" rel="noopener">la page de vérification</a>. En cas de fraude, révoquez-le : la page l’indiquera.</p>
        <ul class="historique" id="listeCertificats"><li><small>Chargement…</small></li></ul></div>
      <div class="carte" id="carteCao"><h2>Modèles 3D du portfolio</h2>
        <p>Déposez un fichier <b>STEP</b> (.step / .stp, exporté de SOLIDWORKS, CATIA…). Il est converti ici, dans votre navigateur, en modèle 3D léger :
          les visiteurs du portfolio peuvent le tourner, zoomer, le couper ou masquer ses pièces. Le fichier STEP lui-même n’est pas publié.</p>
        <form id="formCao" class="pile">
          <label>Fichier STEP <input type="file" name="fichier" accept=".step,.stp,.STEP,.STP" required></label>
          <label>Titre <input name="titre" maxlength="120" required placeholder="Ex. : Réducteur à engrenages"></label>
          <label>Description (facultatif) <textarea name="description" maxlength="600" rows="2"></textarea></label>
          <div class="ligne-champs">
            <label>Logiciel <select name="logiciel"><option>SOLIDWORKS</option><option>CATIA V5</option><option>CATIA 3DEXPERIENCE</option><option>Fusion 360</option><option>Inventor</option><option>FreeCAD</option><option value="">—</option></select></label>
            <label>Finesse <select name="qualite"><option value="normale">Normale</option><option value="fine">Fine (plus lourd)</option><option value="brouillon">Légère</option></select></label>
          </div>
          <button class="btn btn-principal" type="submit">Convertir et prévisualiser</button>
          <p class="erreur" id="erreurCao" hidden></p>
        </form>
        <div id="apercuCao" hidden><p id="infoCao"></p><div id="vueCao" class="cao-admin"></div>
          <p><button type="button" class="btn btn-principal" id="publierCao">Publier sur le portfolio</button> <button type="button" class="btn" id="annulerCao">Annuler</button></p></div>
        <ul class="historique" id="listeCao"></ul></div>
      <div class="carte"><h2>Erreurs récentes <span class="pastille" id="nbErreurs" hidden></span></h2>
        <p>Les erreurs rencontrées par les étudiants sur le site ou dans l’application (60 derniers jours), regroupées par message.</p>
        <ul class="historique" id="listeErreurs"><li><small>Chargement…</small></li></ul>
        <button type="button" class="btn" id="viderErreurs" hidden>Tout effacer (corrigé)</button></div>
      <div class="carte" id="carteStats"><h2>Statistiques</h2><div id="zoneStats"><small>Chargement…</small></div></div>
      <div class="carte"><h2>Questions des étudiants <span class="pastille" id="nbSansReponse" hidden></span></h2><ul class="historique" id="questionsRecentes"><li><small>Chargement…</small></li></ul></div>
      <div class="carte" id="carteSignalements" hidden><h2>Messages signalés</h2><ul class="historique" id="signalements"></ul></div>
      <div class="carte" id="carte2fa"><h2>Vérification en deux étapes</h2><div id="zone2fa"><small>Chargement…</small></div></div>
      <div class="carte"><h2>Sauvegarde</h2>
        <p>Télécharge un fichier avec tous les contenus, les comptes (prénom, rôles), la progression et les questions. À faire régulièrement (par exemple chaque semaine) et à garder en lieu sûr.</p>
        <button type="button" class="btn" id="sauvegarde">Télécharger une sauvegarde</button></div>
      <div class="liens-rapides"><a class="btn" href="${SITE}academy.html" target="_blank" rel="noopener">Voir le site</a>
        <a class="btn" href="https://supabase.com/dashboard/project/wqgnwbhwopzlwxnydgti" target="_blank" rel="noopener">Tableau de bord Supabase</a></div>`;
    const sb = etat.sb;
    try {
      const { data, error } = await sb.from('questions').select('auteur,texte,reponse,video_id,cree_le').order('cree_le', { ascending: false }).limit(8);
      if (error) throw error;
      const titre = id => (A.videos.find(v => v.id === id) || { titre: id }).titre;
      $('questionsRecentes').innerHTML = data.length ? data.map(q => `<li>${q.reponse ? '✓' : '•'} <b>${echap(q.auteur || 'Étudiant')}</b> : ${echap(q.texte.slice(0, 140))}<br><small><a href="${SITE}academy.html#video-${encodeURIComponent(q.video_id)}" target="_blank" rel="noopener">${echap(titre(q.video_id))}</a> · ${new Date(q.cree_le).toLocaleString('fr-FR')}${q.reponse ? ' · répondu' : ' · à répondre (depuis la page de la vidéo)'}</small></li>`).join('') : '<li><small>Aucune question pour le moment.</small></li>';
    } catch (e) { $('questionsRecentes').innerHTML = '<li><small>Questions indisponibles.</small></li>'; }
    try {
      const { count } = await sb.from('questions').select('id', { count: 'exact', head: true }).is('reponse', null);
      if (count) { $('nbSansReponse').textContent = count + ' sans réponse'; $('nbSansReponse').hidden = false; }
    } catch (e) {}
    afficherSignalements();
    afficher2fa();
    lierAnnonces();
    afficherStats();
    afficherCertificats();
    afficherErreurs();
    lierCao();
    const mig = $('migrerFiches');
    if (mig) mig.onclick = () => migrerFiches(aMigrer, mig);
    $('sauvegarde').onclick = sauvegarder;
  }

  /** Modèles 3D : STEP → GLB (dans le navigateur), aperçu, puis publication (stockage « medias », dossier cad/). */
  async function lierCao() {
    const sb = etat.sb, f = $('formCao'); if (!f) return;
    const MEDIAS = YASupa.CFG.url + '/storage/v1/object/public/medias/';
    let cao = null, vue = null, pret = null;
    const charger = () => cao || (cao = import(new URL('../cad/cao.js', document.querySelector('script[src*="admin.js"]').src).href));
    const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'modele';
    const lister = async () => {
      const { data } = await sb.from('modeles_cad').select('*').order('ordre').order('cree_le', { ascending: false });
      $('listeCao').innerHTML = (data || []).map(m => `<li>${m.publie ? '✓' : '⏸'} <b>${echap(m.titre)}</b> <small>${echap(m.logiciel || '')} · ${echap(m.dimensions || '')} · ${m.nb_pieces || 1} pièce(s)</small>
        <br><button type="button" class="btn" data-cao-publie="${echap(m.id)}" data-v="${m.publie ? '' : '1'}">${m.publie ? 'Masquer' : 'Publier'}</button>
        <button type="button" class="btn" data-cao-suppr="${echap(m.id)}">Supprimer</button>
        <a class="btn" href="${SITE}index.html#modeles-3d" target="_blank" rel="noopener">Voir</a></li>`).join('') || '<li><small>Aucun modèle pour le moment.</small></li>';
      $('listeCao').querySelectorAll('[data-cao-publie]').forEach(b => b.onclick = async () => {
        const r = await sb.from('modeles_cad').update({ publie: !!b.dataset.v }).eq('id', b.dataset.caoPublie); if (r.error) alert(messageErreur(r.error)); lister();
      });
      $('listeCao').querySelectorAll('[data-cao-suppr]').forEach(b => b.onclick = async () => {
        const m = (data || []).find(x => x.id === b.dataset.caoSuppr);
        if (!m || !confirm('Supprimer définitivement « ' + m.titre + ' » du portfolio ?')) return;
        const r = await sb.from('modeles_cad').delete().eq('id', m.id); if (r.error) { alert(messageErreur(r.error)); return; }
        await sb.storage.from('medias').remove([m.fichier, m.miniature].filter(Boolean));
        lister();
      });
    };
    const fermerApercu = () => { if (vue) vue.fermer(); vue = null; pret = null; $('apercuCao').hidden = true; };
    f.onsubmit = async e => {
      e.preventDefault();
      const err = $('erreurCao'); err.hidden = true;
      const fichier = f.elements.fichier.files[0]; if (!fichier) return;
      if (fichier.size > 150e6) { err.textContent = 'Fichier trop lourd (150 Mo au plus).'; err.hidden = false; return; }
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Conversion en cours… (le premier fichier prend quelques secondes de plus)';
      fermerApercu();
      try {
        const m = await charger();
        const r = await m.convertirStep(await fichier.arrayBuffer(), f.elements.qualite.value);
        const glb = await m.exporterGlb(r.groupe), image = await m.miniature(r.groupe);
        if (glb.byteLength > 30e6) throw new Error('Modèle trop lourd une fois converti (' + Math.round(glb.byteLength / 1e6) + ' Mo, 30 au plus) : choisissez la finesse « Légère ».');
        pret = { glb, image, r, titre: f.elements.titre.value.trim(), description: f.elements.description.value.trim(), logiciel: f.elements.logiciel.value };
        $('infoCao').textContent = `${r.nbPieces} pièce(s), ${r.nbFaces} faces · ${r.dimensions} · ${Math.round(glb.byteLength / 1024)} Ko à télécharger pour les visiteurs`;
        $('apercuCao').hidden = false;
        vue = await m.visionneuse($('vueCao'), URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })), { titre: pret.titre, dimensions: r.dimensions });
      } catch (x) { err.textContent = 'Conversion impossible : ' + (x.message || x); err.hidden = false; }
      btn.disabled = false; btn.textContent = 'Convertir et prévisualiser';
    };
    $('annulerCao').onclick = fermerApercu;
    $('publierCao').onclick = async () => {
      if (!pret) return;
      const b = $('publierCao'); b.disabled = true; b.textContent = 'Publication…';
      try {
        const { data: existants } = await sb.from('modeles_cad').select('id,ordre');
        let id = slug(pret.titre), n = 2; while ((existants || []).some(x => x.id === id)) id = slug(pret.titre) + '-' + n++;
        const ext = pret.image.type === 'image/webp' ? 'webp' : 'png';
        const u1 = await sb.storage.from('medias').upload('cad/' + id + '.glb', new Blob([pret.glb], { type: 'model/gltf-binary' }), { contentType: 'model/gltf-binary', upsert: true });
        if (u1.error) throw u1.error;
        const u2 = await sb.storage.from('medias').upload('cad/' + id + '.' + ext, pret.image, { contentType: pret.image.type, upsert: true });
        if (u2.error) throw u2.error;
        const ordre = Math.max(0, ...(existants || []).map(x => x.ordre || 0)) + 1;
        const r = await sb.from('modeles_cad').insert({ id, titre: pret.titre, description: pret.description || null, logiciel: pret.logiciel || null, fichier: 'cad/' + id + '.glb',
          miniature: 'cad/' + id + '.' + ext, dimensions: pret.r.dimensions, nb_pieces: pret.r.nbPieces, nb_faces: pret.r.nbFaces, ordre });
        if (r.error) throw r.error;
        fermerApercu(); f.reset(); lister();
        alert('Modèle publié : il apparaît maintenant dans la section « Modèles 3D » du portfolio.');
      } catch (x) { alert('Publication impossible : ' + messageErreur(x) + '\n\nDétail : ' + ((x && (x.message || x.error)) || x)); }
      b.disabled = false; b.textContent = 'Publier sur le portfolio';
    };
    lister();
  }

  /** Erreurs du site : regroupées par message, avec le nombre, la dernière date, la page et l'appareil. */
  async function afficherErreurs() {
    const sb = etat.sb, ul = $('listeErreurs'); if (!ul) return;
    const { data, error } = await sb.from('erreurs_client').select('*').order('cree_le', { ascending: false }).limit(500);
    if (error) { ul.innerHTML = '<li><small>Indisponible.</small></li>'; return; }
    const groupes = {};
    (data || []).forEach(e => { const g = groupes[e.message] = groupes[e.message] || { n: 0, comptes: new Set(), dernier: e }; g.n++; if (e.user_id) g.comptes.add(e.user_id); });
    const liste = Object.entries(groupes).sort((a, b) => b[1].n - a[1].n);
    const app = ua => /YousfiAcademyApp/.test(ua) ? 'application Android' : /Android/.test(ua) ? 'Android (navigateur)' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'autre';
    if (liste.length) { $('nbErreurs').textContent = data.length; $('nbErreurs').hidden = false; $('viderErreurs').hidden = false; }
    ul.innerHTML = liste.map(([m, g]) => `<li><b>${echap(m)}</b> <small>× ${g.n}${g.comptes.size ? ' · ' + g.comptes.size + ' compte(s)' : ''}</small>
      <br><small>${echap(g.dernier.source || '')} · page ${echap(g.dernier.page || '')} · ${app(g.dernier.appareil || '')} · version ${echap(g.dernier.version || '?')} · ${new Date(g.dernier.cree_le).toLocaleString('fr-FR')}</small></li>`).join('')
      || '<li><small>Aucune erreur signalée. ✓</small></li>';
    $('viderErreurs').onclick = async () => {
      if (!confirm('Effacer toutes les erreurs enregistrées ? (à faire une fois le problème corrigé)')) return;
      const r = await sb.from('erreurs_client').delete().gte('id', 0); if (r.error) alert(messageErreur(r.error)); afficherErreurs();
    };
  }

  /** Registre des certificats : vérifier, révoquer ou rétablir. */
  async function afficherCertificats() {
    const sb = etat.sb, ul = $('listeCertificats'); if (!ul) return;
    const { data, error } = await sb.from('certificats').select('*').order('delivre_le', { ascending: false }).limit(200);
    if (error) { ul.innerHTML = '<li><small>Registre indisponible.</small></li>'; return; }
    ul.innerHTML = (data || []).map(c => `<li>${c.revoque ? '⛔' : '✓'} <b>${echap(c.nom)}</b> — ${echap(c.formation)} <small>(${echap(c.niveau)}${c.score != null ? ', ' + c.score + ' %' : ''})</small>
      <br><small><a href="${SITE}verifier.html?id=${encodeURIComponent(c.id)}" target="_blank" rel="noopener">${echap(c.id)}</a> · ${new Date(c.delivre_le).toLocaleDateString('fr-FR')}${c.revoque ? ' · révoqué : ' + echap(c.motif || '') : ''}</small>
      <br><button type="button" class="btn" data-cert="${echap(c.id)}" data-revoque="${c.revoque ? '1' : ''}">${c.revoque ? 'Rétablir' : 'Révoquer'}</button></li>`).join('') || '<li><small>Aucun certificat délivré pour le moment.</small></li>';
    ul.querySelectorAll('[data-cert]').forEach(b => b.onclick = async () => {
      const retablir = !!b.dataset.revoque;
      const motif = retablir ? null : prompt('Motif de la révocation (visible sur la page de vérification) :', 'Certificat annulé');
      if (!retablir && motif == null) return;
      if (!confirm(retablir ? 'Rétablir ce certificat ?' : 'Révoquer ce certificat ? La page de vérification indiquera qu’il est annulé.')) return;
      const r = await sb.from('certificats').update({ revoque: !retablir, motif: retablir ? null : String(motif).slice(0, 300) }).eq('id', b.dataset.cert);
      if (r.error) alert(messageErreur(r.error)); afficherCertificats();
    });
  }

  /** Annonces : notification envoyée à tous les étudiants (cloche, alerte, téléphone). */
  async function lierAnnonces() {
    const sb = etat.sb, f = $('formAnnonce'); if (!f) return;
    f.elements.lien.onchange = () => { f.elements.autre.hidden = f.elements.lien.value !== 'autre'; };
    const lister = async () => {
      const { data } = await sb.from('annonces').select('*').order('id', { ascending: false }).limit(10);
      $('listeAnnonces').innerHTML = (data || []).map(a => `<li><b>${echap(a.titre)}</b>${a.texte ? ' — ' + echap(a.texte.slice(0, 120)) : ''}<br><small>${new Date(a.cree_le).toLocaleString('fr-FR')}${a.lien ? ' · ' + echap(a.lien) : ''}</small>
        <button type="button" class="btn" data-annonce-suppr="${a.id}">Supprimer</button></li>`).join('') || '<li><small>Aucune notification envoyée.</small></li>';
      $('listeAnnonces').querySelectorAll('[data-annonce-suppr]').forEach(b => b.onclick = async () => {
        if (!confirm('Supprimer cette notification ? Elle disparaîtra de la cloche des étudiants.')) return;
        const r = await sb.from('annonces').delete().eq('id', b.dataset.annonceSuppr); if (r.error) alert(messageErreur(r.error)); lister();
      });
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const err = $('erreurAnnonce'); err.hidden = true;
      const lien = f.elements.lien.value === 'autre' ? f.elements.autre.value.trim() : f.elements.lien.value;
      if (f.elements.lien.value === 'autre' && !/^https:\/\/\S+$/.test(lien)) { err.textContent = 'L’adresse doit commencer par https://'; err.hidden = false; return; }
      if (!confirm('Envoyer cette notification à tous les étudiants ?')) return;
      const r = await sb.from('annonces').insert({ titre: f.elements.titre.value.trim(), texte: f.elements.texte.value.trim() || null, lien: lien || null });
      if (r.error) { err.textContent = messageErreur(r.error); err.hidden = false; return; }
      f.reset(); f.elements.autre.hidden = true; lister();
    };
    lister();
  }

  /** Statistiques : étudiants actifs, inscriptions, vidéos (terminées, abandons), questions de quiz les plus ratées. */
  async function afficherStats() {
    const sb = etat.sb, zone = $('zoneStats'), A = etat.A;
    const [r, suivi] = await Promise.all([sb.rpc('stats_admin'), sb.from('etat_etudiant').select('donnees')]);
    if (r.error) { zone.innerHTML = `<small>Statistiques indisponibles : ${echap(messageErreur(r.error))}</small>`; return; }
    const S = r.data;
    const barres = (l, cl) => { const m = Math.max(1, ...l.map(x => x.n)); return `<div class="barres ${cl || ''}">${l.map(x => `<span style="height:${Math.max(3, x.n / m * 100)}%" title="${new Date(x.jour + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} : ${x.n}"></span>`).join('')}</div>`; };
    const titreVideo = id => (A.videos.find(v => v.id === id) || { titre: id }).titre;
    // visionnage : part des étudiants encore là à chaque instant de la vidéo
    const courbes = {};
    (suivi.data || []).forEach(x => Object.entries((x.donnees || {})['ya-visionnage'] || {}).forEach(([id, bits]) => {
      if (typeof bits !== 'string' || !bits.length) return;
      const c = courbes[id] = courbes[id] || { n: 0, seg: new Array(20).fill(0), moy: 0 };
      c.n++; c.moy += (bits.match(/1/g) || []).length / bits.length;
      for (let k = 0; k < 20; k++) { const i = Math.min(bits.length - 1, Math.floor(k / 20 * bits.length)); if (bits[i] === '1') c.seg[k]++; }
    }));
    const courbe = c => { const pts = c.seg.map((v, k) => `${(k / 19 * 100).toFixed(1)},${(30 - v / c.n * 28).toFixed(1)}`).join(' ');
      return `<svg class="courbe" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#1D4F91" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`; };
    const abandon = c => { const k = c.seg.findIndex(v => v / c.n < 0.5); return k < 0 ? 'regardée en entier par la plupart' : `la moitié décroche vers ${Math.round(k / 20 * 100)} %`; };
    const vids = A.videos.map(v => ({ v, fin: (S.videos_terminees || {})[v.id] || 0, c: courbes[v.id] })).sort((a, b) => b.fin - a.fin);
    const texteQuestion = q => { const src = q.video ? A.videos.find(v => v.id === q.quiz) : A.notes.find(n => n.id === q.quiz); const qq = src && src.quiz && src.quiz[q.question]; return qq ? (qq.q || qq.question || '') : '(question supprimée)'; };
    const rates = (S.quiz || []).filter(q => q.reponses >= 1 && q.fausses > 0).sort((a, b) => b.fausses / b.reponses - a.fausses / a.reponses || b.fausses - a.fausses).slice(0, 10);
    zone.innerHTML = `<div class="tuiles">
        <div class="tuile"><b>${S.comptes}</b><span>comptes</span></div>
        <div class="tuile"><b>${S.actifs_7j}</b><span>actifs sur 7 jours</span></div>
        <div class="tuile"><b>${S.actifs_30j}</b><span>actifs sur 30 jours</span></div></div>
      <h3>Étudiants actifs par jour (30 jours)</h3>${barres(S.actifs_jour)}
      <h3>Inscriptions par jour (30 jours)</h3>${barres(S.inscriptions_jour, 'barres--or')}
      <h3>Vidéos</h3>
      <table class="stats-table"><thead><tr><th>Vidéo</th><th>Terminée par</th><th>Visionnage (début → fin)</th><th>Abandon</th></tr></thead><tbody>
        ${vids.map(({ v, fin, c }) => `<tr><td>${echap(v.titre)}</td><td>${fin}</td><td>${c ? courbe(c) + `<small>${c.n} étudiant(s), ${Math.round(c.moy / c.n * 100)} % en moyenne</small>` : '<small>—</small>'}</td><td><small>${c ? abandon(c) : '—'}</small></td></tr>`).join('')}
      </tbody></table>
      <h3>Questions de quiz les plus ratées</h3>
      ${rates.length ? `<table class="stats-table"><thead><tr><th>Question</th><th>Quiz</th><th>Ratée</th></tr></thead><tbody>
        ${rates.map(q => `<tr><td>${echap(texteQuestion(q))}</td><td><small>${echap(q.video ? 'Vidéo : ' + titreVideo(q.quiz) : 'Note : ' + ((A.notes.find(n => n.id === q.quiz) || {}).titre || q.quiz))}</small></td><td><b>${Math.round(q.fausses / q.reponses * 100)} %</b><br><small>${q.fausses} / ${q.reponses}</small></td></tr>`).join('')}
      </tbody></table>` : '<p><small>Pas encore assez de réponses : les statistiques se remplissent à mesure que les étudiants répondent aux quiz.</small></p>'}`;
  }

  /** Messages signalés par les étudiants : voir, supprimer la question ou ignorer le signalement. */
  async function afficherSignalements() {
    const sb = etat.sb;
    const { data, error } = await sb.from('signalements').select('id,raison,cree_le,question_id,questions(id,auteur,texte,video_id)').order('cree_le', { ascending: false }).limit(50);
    if (error || !data || !data.length) { $('carteSignalements').hidden = true; return; }
    const titre = id => (etat.A.videos.find(v => v.id === id) || { titre: id }).titre;
    $('carteSignalements').hidden = false;
    $('signalements').innerHTML = data.map(s => { const q = s.questions || {}; return `<li><b>${echap(q.auteur || 'Étudiant')}</b> : ${echap(String(q.texte || '').slice(0, 200))}
      <br><small>Motif : ${echap(s.raison || '—')} · <a href="${SITE}academy.html#video-${encodeURIComponent(q.video_id || '')}" target="_blank" rel="noopener">${echap(titre(q.video_id))}</a> · ${new Date(s.cree_le).toLocaleString('fr-FR')}</small>
      <br><button type="button" class="btn" data-sig-suppr="${q.id}">Supprimer le message</button> <button type="button" class="btn" data-sig-ignorer="${s.id}">Ignorer</button></li>`; }).join('');
    $('signalements').querySelectorAll('[data-sig-suppr]').forEach(b => b.onclick = async () => {
      if (!confirm('Supprimer définitivement ce message ?')) return;
      const r = await sb.from('questions').delete().eq('id', b.dataset.sigSuppr);
      if (r.error) alert(messageErreur(r.error)); afficherSignalements();
    });
    $('signalements').querySelectorAll('[data-sig-ignorer]').forEach(b => b.onclick = async () => {
      const r = await sb.from('signalements').delete().eq('id', b.dataset.sigIgnorer);
      if (r.error) alert(messageErreur(r.error)); afficherSignalements();
    });
  }

  /** Activer la vérification en deux étapes (application Google Authenticator, Microsoft Authenticator, 2FAS…). */
  async function afficher2fa() {
    const sb = etat.sb, zone = $('zone2fa');
    let liste = [];
    try { const { data } = await sb.auth.mfa.listFactors(); liste = (data && data.all) || []; } catch (e) { zone.innerHTML = '<small>Indisponible.</small>'; return; }
    const ok = liste.find(f => f.factor_type === 'totp' && f.status === 'verified');
    if (ok) { zone.innerHTML = '<p>✓ <b>Activée.</b> Yousfi Admin demande le code de votre application à chaque nouvelle connexion. Sans ce code, le mot de passe seul ne donne aucun droit sur les contenus.</p>'; return; }
    zone.innerHTML = `<p>⚠️ <b>Désactivée.</b> Aujourd’hui, votre mot de passe suffit pour modifier ou supprimer tous les contenus. Activez la vérification en deux étapes : il faudra en plus un code à 6 chiffres affiché par une application sur votre téléphone.</p>
      <button type="button" class="btn btn-principal" id="activer2fa">Activer</button>`;
    $('activer2fa').onclick = async () => {
      try {
        for (const f of liste.filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });   // essai précédent inachevé
        const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Yousfi Admin', issuer: 'Yousfi Academy' });
        if (error) throw error;
        zone.innerHTML = `<ol>
            <li>Installez une application d’authentification sur votre téléphone (Google Authenticator, Microsoft Authenticator, 2FAS…).</li>
            <li>Dans l’application : « Ajouter » → « Scanner un code QR », puis scannez ce code :<br><img class="qr2fa" alt="Code QR à scanner" src="${data.totp.qr_code}" width="200" height="200"><br>
              <small>Impossible de scanner ? Saisissez cette clé dans l’application : <code>${echap(data.totp.secret)}</code></small></li>
            <li>Entrez le code à 6 chiffres affiché par l’application :</li></ol>
          <form id="form2fa" class="pile"><input id="code2fa" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
          <button class="btn btn-principal" type="submit">Vérifier et activer</button><p class="erreur" id="erreur2fa" hidden></p></form>
          <p><small>Gardez l’application sur votre téléphone : sans elle, il faudra désactiver la vérification depuis le tableau de bord Supabase (Authentication → Users → votre compte).</small></p>`;
        $('form2fa').onsubmit = async e => {
          e.preventDefault();
          const r = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code: $('code2fa').value.trim() });
          if (r.error) { $('erreur2fa').textContent = 'Code incorrect ou expiré : réessayez avec le code affiché maintenant.'; $('erreur2fa').hidden = false; return; }
          afficher2fa();
        };
      } catch (x) { zone.innerHTML = `<p class="erreur">${echap(messageErreur(x))}</p>`; }
    };
  }

  /** Copie les fiches PDF publiques (GitHub) dans le stockage privé, puis met à jour la base. */
  async function migrerFiches(liste, bouton) {
    if (nbModifs() && !confirm('Des modifications ne sont pas publiées : elles seront publiées en même temps. Continuer ?')) return;
    bouton.disabled = true;
    const j = t => { const li = document.createElement('li'); li.textContent = t; $('journalFiches').appendChild(li); };
    try {
      for (const d of liste) {
        j('Copie de ' + d.fichier + '…');
        const r = await fetch(SITE + d.fichier, { cache: 'no-store' }); if (!r.ok) throw new Error('Fichier introuvable : ' + d.fichier);
        const nom = d.fichier.split('/').pop();
        const up = await etat.sb.storage.from('fiches').upload(nom, await r.blob(), { upsert: true, contentType: 'application/pdf' });
        if (up.error) throw up.error;
        const x = etat.A.documents.find(y => y.id === d.id); x.fichier = 'supabase://fiches/' + nom;
      }
      await YASupa.ecrire(etat.sb, etat.base.A, etat.A, j);
      etat.base = { A: copie(etat.A) }; majEtat();
      j('✓ Les fiches sont maintenant privées.'); toast('Fiches protégées.');
      setTimeout(afficher, 1500);
    } catch (e) { j('✗ ' + messageErreur(e)); bouton.disabled = false; }
  }

  /** Sauvegarde JSON : tout ce que le compte admin peut lire (les notes personnelles des étudiants restent privées). */
  async function sauvegarder() {
    const b = $('sauvegarde'); b.disabled = true; b.textContent = 'Préparation…';
    try {
      const tables = ['config_site', 'categories', 'playlists', 'documents', 'notes', 'quiz_questions', 'videos', 'videos_versions', 'reels',
        'profils', 'roles_utilisateurs', 'progression_videos', 'tentatives_quiz', 'exercices_reussis', 'reels_aimes', 'questions', 'video_questions', 'etat_etudiant', 'signalements', 'certificats', 'annonces', 'classement', 'erreurs_client', 'modeles_cad'];
      const out = { projet: 'yousfi-academy', date: new Date().toISOString(), tables: {} };
      for (const tb of tables) {
        const { data, error } = await etat.sb.from(tb).select('*');
        if (error) throw new Error(tb + ' : ' + error.message);
        out.tables[tb] = data;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
      a.download = 'yousfi-academy-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
      toast('Sauvegarde téléchargée.');
    } catch (e) { alert('Sauvegarde impossible : ' + messageErreur(e)); }
    b.disabled = false; b.textContent = 'Télécharger une sauvegarde';
  }

  function afficherReglages(c) {
    c.innerHTML = `<div class="entete"><h1>⚙ Réglages</h1><div class="droite"><button type="button" class="btn btn-principal" id="appliquerReglages">Enregistrer les réglages</button></div></div><div class="carte"><div id="formReglages" class="pile"></div><p class="erreur" id="erreurReglages"></p></div>`;
    const vue = { config: etat.A.config };
    const ctx = formulaire($('formReglages'), REGLAGES, vue, false);
    $('appliquerReglages').onclick = async () => {
      try {
        const cible = copie(vue);
        await appliquerFormulaire(ctx, cible);
        etat.A.config = cible.config;
        majEtat(); afficher(); toast('Réglages enregistrés. Pensez à publier.');
      } catch (e) { $('erreurReglages').textContent = e.message; }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  Modifications en attente et publication                             */
  /* ------------------------------------------------------------------ */
  function nbModifs() {
    if (!etat.base) return 0;
    let n = 0;
    for (const k of new Set(Object.keys(etat.A).concat(Object.keys(etat.base.A)))) {
      const a = etat.A[k], b = etat.base.A[k];
      if (Array.isArray(a) && Array.isArray(b)) {
        const ids = new Set(a.concat(b).map(x => x.id || JSON.stringify(x)));
        let m = 0;
        for (const id of ids) { const x = a.find(y => (y.id || JSON.stringify(y)) === id), y = b.find(z => (z.id || JSON.stringify(z)) === id); if (JSON.stringify(x) !== JSON.stringify(y)) m++; }
        if (!m && JSON.stringify(a) !== JSON.stringify(b)) m++;   // seulement l'ordre a changé
        n += m;
      } else if (JSON.stringify(a) !== JSON.stringify(b)) n++;
    }
    return n;
  }
  function majEtat() {
    const n = nbModifs();
    $('enAttente').textContent = n ? n + ' modification' + (n > 1 ? 's' : '') + ' non publiée' + (n > 1 ? 's' : '') : 'Tout est publié';
    $('enAttente').classList.toggle('actif', !!n);
    $('publier').disabled = !n; $('annuler').disabled = !n;
  }

  /** Envoie les fichiers en attente dans le stockage et remplace leurs chemins provisoires par l'adresse finale. */
  async function envoyerFichiers(j) {
    const remplacements = new Map();
    for (const [chemin, blob] of etat.fichiers) {
      if (!JSON.stringify(etat.A).includes(JSON.stringify(chemin))) continue;          // plus utilisé
      const pdf = /\.pdf$/i.test(chemin);
      const seau = pdf ? 'fiches' : 'medias', nom = pdf ? chemin.split('/').pop() : chemin;
      j('Envoi de ' + nom + ' (' + taille(blob.size) + ')…');
      const r = await etat.sb.storage.from(seau).upload(nom, blob, { upsert: true, contentType: blob.type || (pdf ? 'application/pdf' : 'image/jpeg') });
      if (r.error) throw r.error;
      remplacements.set(chemin, pdf ? 'supabase://fiches/' + nom : etat.sb.storage.from('medias').getPublicUrl(nom).data.publicUrl);
    }
    if (remplacements.size) {
      let s = JSON.stringify(etat.A);
      remplacements.forEach((v, k) => { s = s.split(JSON.stringify(k)).join(JSON.stringify(v)); });
      etat.A = JSON.parse(s);
    }
  }

  async function publierTout() {
    const n = nbModifs(); if (!n) return;
    if (!confirm(`Publier ${n} modification${n > 1 ? 's' : ''} sur le site et dans l'application ?`)) return;
    const fen = $('contenu'); fen.insertAdjacentHTML('afterbegin', '<ol class="journal" id="journalPub"></ol>');
    const j = (t, cl) => { const li = document.createElement('li'); li.textContent = t; if (cl) li.className = cl; $('journalPub').appendChild(li); li.scrollIntoView({ block: 'nearest' }); };
    $('publier').disabled = true;
    try {
      j('Préparation…');
      await envoyerFichiers(j);
      await YASupa.ecrire(etat.sb, etat.base.A, etat.A, j);
      j('✓ Publié. Le site et l\'application affichent les changements au prochain chargement.', 'ok');
      etat.base = { A: copie(etat.A) }; etat.fichiers.clear(); majEtat(); setTimeout(afficher, 2500);
    } catch (e) {
      j('✗ ' + messageErreur(e), 'ko'); $('publier').disabled = false;
    }
  }
  function messageErreur(err) {
    const m = (err && (err.message || err.error_description)) || String(err);
    if (/row-level security|permission denied|42501/i.test(m)) return 'Refusé par la base : ce compte n’a pas le rôle admin.';
    if (/JWT|session|expired/i.test(m)) return 'Session expirée : déconnectez-vous puis reconnectez-vous.';
    if (/Failed to fetch|NetworkError|hors ligne/i.test(m)) return 'Connexion impossible : vérifiez votre accès à Internet.';
    return m;
  }

  /* ------------------------------------------------------------------ */
  /*  Connexion (compte Yousfi Academy avec le rôle admin)                */
  /* ------------------------------------------------------------------ */
  async function client() {
    if (!etat.sb) etat.sb = await YASupa.charger({ auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    return etat.sb;
  }
  async function ouvrirSession(session) {
    const sb = await client();
    const r = await sb.rpc('est_admin');
    if (r.error) throw r.error;
    if (!r.data && await codeDemande(sb)) {             // 2 étapes activées : mot de passe seul ne suffit pas
      $('formConnexion').hidden = true; $('formCode').hidden = false; $('codeAdmin').focus(); return;
    }
    if (!r.data) { await sb.auth.signOut(); throw new Error('Ce compte n’a pas le rôle admin. Seul le fondateur peut ouvrir Yousfi Admin.'); }
    const { data: p } = await sb.from('profils').select('nom').eq('id', session.user.id).maybeSingle();
    etat.login = (p && p.nom) || session.user.email;
    const A = await YASupa.lire(sb);
    etat.base = { A: copie(A) }; etat.A = copie(A); etat.filtre = '__tout__';
    $('avatar').hidden = true; $('compte').hidden = false; $('publierZone').hidden = false; $('menuBtn').hidden = false;
    $('ecranConnexion').hidden = true; $('ecranAdmin').hidden = false;
    majEtat(); afficher();
  }
  async function codeDemande(sb) {
    try { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); return !!(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2'); }
    catch (e) { return false; }
  }
  async function validerCode(code) {
    const sb = await client();
    const { data } = await sb.auth.mfa.listFactors();
    const f = data && data.totp && data.totp.find(x => x.status === 'verified');
    if (!f) throw new Error('Aucune application d’authentification enregistrée.');
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() });
    if (error) throw new Error('Code incorrect ou expiré.');
    const { data: s } = await sb.auth.getSession();
    $('formCode').hidden = true;
    await ouvrirSession(s.session);
  }
  let captchaAdmin = null;
  async function connecter(email, mdp) {
    const sb = await client();
    const captchaToken = captchaAdmin ? await captchaAdmin.jeton() : undefined;
    if (YASupa.CFG.turnstile && !captchaToken) throw new Error('Cochez la vérification « Je ne suis pas un robot ».');
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password: mdp, options: { captchaToken } });
    if (captchaAdmin) captchaAdmin.reinit();
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect.' : error.message);
    await ouvrirSession(data.session);
  }
  async function deconnecter() {
    if (nbModifs() && !confirm('Des modifications ne sont pas publiées. Se déconnecter quand même ?')) return;
    try { await etat.sb.auth.signOut(); } catch (e) {}
    etat.base = null; location.reload();
  }

  /* ------------------------------------------------------------------ */
  /*  Branchements                                                        */
  /* ------------------------------------------------------------------ */
  function demarrer() {
    $('formConnexion').addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('erreurConnexion'); err.hidden = true;
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
      try { await connecter($('email').value, $('motdepasse').value); $('motdepasse').value = ''; }
      catch (x) { err.textContent = messageErreur(x); err.hidden = false; }
      btn.disabled = false;
    });
    captchaAdmin = YASupa.captcha($('captchaAdmin'));
    $('formCode').addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('erreurCode'); err.hidden = true;
      try { await validerCode($('codeAdmin').value); } catch (x) { err.textContent = x.message; err.hidden = false; }
    });
    $('deconnexion').onclick = deconnecter;
    $('publier').onclick = publierTout;
    $('annuler').onclick = () => {
      if (!confirm('Abandonner toutes les modifications non publiées ?')) return;
      etat.A = copie(etat.base.A); etat.fichiers.clear(); majEtat(); afficher();
    };
    $('menuBtn').onclick = () => $('menu').classList.toggle('ouvert');
    document.addEventListener('click', e => {
      const s = e.target.closest('[data-section]');
      if (s) { etat.section = s.dataset.section; $('menu').classList.remove('ouvert'); afficher(); window.scrollTo(0, 0); return; }
      const b = e.target.closest('[data-editer],[data-supprimer],[data-monter],[data-descendre]');
      if (!b) return;
      if (b.dataset.editer != null) editer(etat.section, +b.dataset.editer);
      else if (b.dataset.supprimer != null) supprimer(etat.section, +b.dataset.supprimer);
      else if (b.dataset.monter != null) deplacer(etat.section, +b.dataset.monter, -1);
      else deplacer(etat.section, +b.dataset.descendre, 1);
    });
    $('fenetreFermer').onclick = $('fenetreAnnuler').onclick = fermerFenetre;
    window.addEventListener('beforeunload', e => { if (etat.base && nbModifs()) { e.preventDefault(); e.returnValue = ''; } });

    // déjà connecté sur ce navigateur (même compte que le site) : entrée directe
    client().then(sb => sb.auth.getSession()).then(({ data }) => { if (data && data.session) return ouvrirSession(data.session); })
      .catch(x => { const err = $('erreurConnexion'); err.textContent = messageErreur(x); err.hidden = false; });
  }

  // Fonctions exposées pour les tests automatiques
  window.YAAdmin = { slug, idYoutube, etat: () => etat, nbModifs };
  demarrer();
})();
