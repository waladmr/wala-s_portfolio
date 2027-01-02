(function () {
  'use strict';

  const SITE = 'https://waladmr.github.io/wala-s_portfolio/';
  const TAILLE_MAX = 20 * 1024 * 1024;

  const { ico, badge, btnIco, lienIco, avatar, vide, attente, tableau, graphe } = window.YAAdminUI;
  const $ = id => document.getElementById(id);
  const etat = {
    sb: null, login: '', email: '', moi: '', nb: {}, onglet: '', vue: '',
    base: null,
    A: null,
    fichiers: new Map(),
    section: 'accueil', filtre: ''
  };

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
  function urlFichier(chemin) {
    if (!chemin) return '';
    if (etat.fichiers.has(chemin)) { const b = etat.fichiers.get(chemin); return b._url || (b._url = URL.createObjectURL(b)); }
    if (chemin.startsWith('supabase://')) return '';
    return /^https?:/.test(chemin) ? chemin : SITE + chemin;
  }

  const NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé'];
  const LANGUES_COURS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['ar', 'العربية']];
  const optCategories = () => etat.A.categories.map(c => [c.id, c.titre]);
  const optPlaylists = () => [['', '— Hors formation —']].concat(etat.A.playlists.map(p => [p.id, p.titre]));
  const optNotes = () => [['', '— Aucune —']].concat(etat.A.notes.map(n => [n.id, n.titre]));
  const optDocuments = () => [['', '— Aucun —']].concat(etat.A.documents.map(d => [d.id, d.titre]));
  function dossierVideos(playlist) {
    const v = etat.A.videos.find(x => x.playlist === playlist && /^videos\/.+\//.test(x.video || ''));
    return v ? v.video.slice(0, v.video.lastIndexOf('/') + 1) : 'videos/' + (playlist || 'divers') + '/';
  }

  const SECTIONS = {
    videos: {
      titre: 'Vidéos', ic: 'video', nom: 'vidéo', noms: 'vidéos', brouillon: true, cle: 'videos', singulier: 'une vidéo',
      resume: v => [v.niveau, v.duree, v.video ? 'MP4' : v.youtube ? 'YouTube' : 'bientôt disponible', (v.quiz || []).length ? (v.quiz || []).length + ' question(s)' : 'pas de quiz'].filter(Boolean).join(' · '),
      vignette: v => v.miniature ? `<img class="vignette" src="${echap(urlFichier(v.miniature))}" alt="" loading="lazy">` : (v.youtube ? `<img class="vignette" src="https://i.ytimg.com/vi/${echap(v.youtube)}/mqdefault.jpg" alt="" loading="lazy">` : `<span class="vignette">${ico('video')}</span>`),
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
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', playlist: etat.filtre === '__tout__' ? '' : etat.filtre || '', niveau: 'Intermédiaire', duree: '', youtube: '', video: '', miniature: '', description: '', quiz: [] }),
      avantEnregistrer: v => {
        const p = etat.A.playlists.find(x => x.id === v.playlist);
        if (p && !v._categorieTouchee) v.categorie = p.categorie;
      }
    },
    playlists: {
      titre: 'Formations', ic: 'cours', nom: 'formation', noms: 'formations', brouillon: true, cle: 'playlists', singulier: 'une formation',
      resume: p => (etat.A.categories.find(c => c.id === p.categorie) || {}).titre + ' · ' + etat.A.videos.filter(v => v.playlist === p.id).length + ' vidéo(s)' + ((LANGUES_COURS.find(l => l[0] === p.langue && l[0] !== 'fr') || []).slice(1).map(l => ' · ' + l)[0] || ''),
      vignette: p => p.miniature ? `<img class="vignette" src="${echap(urlFichier(p.miniature))}" alt="" loading="lazy">` : `<span class="vignette">${ico('cours')}</span>`,
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories },
        { cle: 'langue', label: 'Langue du cours', type: 'select', options: () => LANGUES_COURS },
        { cle: 'annee', label: 'Année du cycle ingénieur', type: 'annee', demi: true },
        { cle: 'module', label: 'Code du module (ex. GM12-21)', type: 'text', demi: true },
        { cle: 'description', label: 'Description', type: 'textarea' },
        { cle: 'objectifs', label: 'Objectifs (ce que l’élève saura faire)', type: 'liste' },
        { cle: 'youtube_liste', label: 'Playlist YouTube (lien)', type: 'text' },
        { cle: 'acces_libre', label: 'Accès libre (toutes les vidéos ouvertes, quiz sans les 80 %)', type: 'select', options: () => [['false', 'Non : leçons dans l’ordre'], ['true', 'Oui : accès libre']] },
        { cle: 'miniature', label: 'Miniature de la formation (16:9)', type: 'image', chemin: (p, e) => 'formations/' + p.id + '-' + Date.now().toString(36) + '.' + e }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', annee: 1, module: '', description: '', objectifs: [], youtube_liste: '', miniature: '', acces_libre: false, langue: 'fr', version_de: '' }),
      references: p => etat.A.videos.filter(v => v.playlist === p.id).map(v => 'la vidéo « ' + v.titre + ' »')
    },
    reels: {
      titre: 'Reels', ic: 'reel', nom: 'reel', noms: 'reels', brouillon: true, cle: 'reels', singulier: 'un reel',
      resume: r => [r.date, r.duree, r.video ? 'MP4' : r.youtube ? 'YouTube Shorts' : 'sans vidéo'].filter(Boolean).join(' · '),
      vignette: r => r.miniature ? `<img class="vignette" src="${echap(urlFichier(r.miniature))}" alt="" loading="lazy">` : (r.youtube ? `<img class="vignette" src="https://i.ytimg.com/vi/${echap(r.youtube)}/hqdefault.jpg" alt="" loading="lazy">` : `<span class="vignette">${ico('reel')}</span>`),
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
      titre: 'Thèmes', ic: 'grille', nom: 'thème', noms: 'thèmes', cle: 'categories', singulier: 'un thème',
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
      titre: 'Fiches PDF', ic: 'pdf', nom: 'fiche', noms: 'fiches', brouillon: true, cle: 'documents', singulier: 'une fiche',
      resume: d => (etat.A.categories.find(c => c.id === d.categorie) || {}).titre + ' · ' + (d.pages || '?') + ' page(s)',
      vignette: () => `<span class="vignette vignette--ic">${ico('pdf')}</span>`,
      champs: [
        { cle: 'titre', label: 'Titre', type: 'text', requis: true },
        { cle: 'id', label: 'Identifiant', type: 'id' },
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories, demi: true },
        { cle: 'pages', label: 'Nombre de pages', type: 'number', demi: true },
        { cle: 'fichier', label: 'Fichier PDF', type: 'fichier', accept: 'application/pdf', requis: true, chemin: (d, e) => 'documents/fiches/' + d.id + '.' + e },
        { cle: 'description', label: 'Description', type: 'textarea' },
        { cle: 'playlist', label: 'Formation (ressource de la formation)', type: 'select', options: () => [['', '— aucune —'], ...etat.A.playlists.map(p => [p.id, p.titre])] }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', fichier: '', pages: 1, description: '', playlist: '' }),
      references: d => etat.A.videos.filter(v => v.document === d.id).map(v => 'la vidéo « ' + v.titre + ' »')
    },
    notes: {
      titre: 'Notes et quiz', ic: 'quiz', nom: 'note', noms: 'notes', brouillon: true, cle: 'notes', singulier: 'une note',
      resume: n => (n.lecture || '?') + ' min de lecture · ' + (n.quiz || []).length + ' question(s)',
      vignette: () => `<span class="vignette vignette--ic">${ico('quiz')}</span>`,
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

  let numeroChamp = 0;
  function champ(def, valeur, ctx) {
    const r = creerChamp(def, valeur, ctx), lib = r.el.querySelector(':scope > label'), l = [...r.el.querySelectorAll('input, select, textarea')].filter(x => !x.id);
    if (lib && l.length === 1 && !/^(liste|objets)$/.test(def.type)) { l[0].id = 'champ-' + ++numeroChamp; lib.htmlFor = l[0].id; }
    return r;
  }
  function creerChamp(def, valeur, ctx) {
    const box = document.createElement('div'); box.className = 'champ';
    const lib = `<label>${echap(def.label)}</label>`;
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
        l.innerHTML = '<input type="text" aria-label="' + echap(def.label) + '"><button type="button" class="icone-btn" title="Monter" aria-label="Monter">↑</button><button type="button" class="icone-btn" title="Retirer" aria-label="Retirer">✕</button>';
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
        s.innerHTML = '<div class="sous-entete"><span></span><button type="button" class="icone-btn" title="Monter" aria-label="Monter">↑</button><button type="button" class="icone-btn" title="Retirer" aria-label="Retirer">✕</button></div>';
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
      box.innerHTML = lib + (valeur ? `<p class="aide-champ">${echap(valeur)}</p>` : '');
      return { el: box, lire: () => valeur || '' };
    }
    throw new Error('Type de champ inconnu : ' + t);
  }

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

  async function appliquerFormulaire(ctx, cible, avant) {
    for (const [cle, c] of Object.entries(ctx.champs)) definir(cible, cle, c.lire());
    if (avant) avant(cible);
    for (const [cle, c] of Object.entries(ctx.champs)) {
      const d = c.def;
      if (d.type === 'video') continue;
      if (d.type === 'fichier' || d.type === 'image') {
        const f = c.fichier();
        if (f) { const chemin = d.chemin(cible, ext(f.name)); etat.fichiers.set(chemin, f); definir(cible, cle, chemin); }
      }
    }
  }

  function editer(nomSection, index, cible0, quand) {
    const S = SECTIONS[nomSection], liste = etat.A[S.cle], nouveau = index == null;
    const obj = nouveau ? S.nouveau() : copie(liste[index]);
    const corps = $('fenetreCorps'); corps.innerHTML = '';
    const defs = S.sansId ? S.champs : S.champs;
    const ctx = formulaire(corps, defs, obj, nouveau);
    const sortie = S.brouillon ? champSortie(nomSection, nouveau ? null : liste[index], quand) : null;
    if (sortie) corps.appendChild(sortie.el);
    if (ctx.champs.categorie) ctx.champs.categorie.input.addEventListener('change', () => obj._categorieTouchee = true);
    montrerFenetre(nouveau ? 'Ajouter ' + S.singulier : 'Modifier ' + S.singulier, 'Enregistrer');
    if (cible0 && ctx.champs[cible0]) { ctx.champs[cible0].el.scrollIntoView({ block: 'start' }); (ctx.champs[cible0].el.querySelector('textarea, input, button') || corps).focus({ preventScroll: true }); }
    else corps.querySelector('input:not([disabled]), textarea, select')?.focus();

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
        const final = nouveau ? cible : Object.assign(copie(liste[index]), cible);
        Object.keys(final).forEach(k => { if (S.champs.some(d => d.cle === k && d.facultatif) && final[k] === '') delete final[k]; });
        const choix = sortie && sortie.lire(final);
        if (choix && !choix.accepter()) return;
        if (nouveau) liste.push(final); else liste[index] = final;
        if (choix) choix.appliquer(final);
        fermerFenetre(); majEtat(); afficher();
        toast(choix && choix.quand ? 'Prévu pour le ' + dateHeure(choix.quand) + '. Appuyez sur « Publier » pour enregistrer.' : nouveau ? 'Ajouté. Pensez à publier.' : 'Modifié. Pensez à publier.', 5000);
      } catch (err) { $('fenetreErreur').textContent = err.message; }
    };
  }
  let origine = null;
  function montrerFenetre(titre, libelle) {
    origine = document.activeElement; $('fenetreTitre').textContent = titre; $('fenetreErreur').textContent = '';
    $('fenetreValider').hidden = !libelle; $('fenetreValider').disabled = false; $('fenetreValider').textContent = libelle || ''; $('fenetreAnnuler').textContent = libelle ? 'Annuler' : 'Fermer';
    $('voile').hidden = false; document.body.style.overflow = 'hidden';
  }
  function ouvrirFenetre(titre, html, valider, libelle) {
    $('fenetreCorps').innerHTML = html; montrerFenetre(titre, valider ? libelle || 'Enregistrer' : '');
    ($('fenetreCorps').querySelector('input, textarea, select') || $('fenetreFermer')).focus();
    $('fenetre').onsubmit = async e => {
      e.preventDefault(); if (!valider) return;
      const b = $('fenetreValider'); b.disabled = true; $('fenetreErreur').textContent = '';
      try { await valider(e.target); fermerFenetre(); } catch (x) { $('fenetreErreur').textContent = messageErreur(x); }
      b.disabled = false;
    };
  }
  function fermerFenetre() { $('voile').hidden = true; $('fenetreCorps').innerHTML = ''; document.body.style.overflow = ''; if (origine && origine.isConnected) origine.focus(); origine = null; }

  function supprimer(nomSection, index) {
    const S = SECTIONS[nomSection], el = etat.A[S.cle][index];
    const refs = S.references ? S.references(el) : [];
    if (refs.length) { alert('Impossible de supprimer : utilisé par ' + refs.slice(0, 5).join(', ') + (refs.length > 5 ? '…' : '') + '.\nModifiez ou supprimez d’abord ces éléments.'); return; }
    if (!confirm('Supprimer « ' + (el.titre || el.nom) + ' » ?\nLa suppression sera effective à la publication.')) return;
    etat.A[S.cle].splice(index, 1); majEtat(); afficher();
  }
  function deplacer(nomSection, index, sens) {
    const S = SECTIONS[nomSection], l = etat.A[S.cle];
    let j = index + sens;
    if (S.groupe) { const g = S.groupe(l[index]); while (j >= 0 && j < l.length && S.groupe(l[j]) !== g) j += sens; }
    if (j < 0 || j >= l.length) return;
    [l[index], l[j]] = [l[j], l[index]]; majEtat(); afficher();
  }

  const publie = x => x.publie !== false;
  const prevu = x => !publie(x) && !!x.publier_le;
  const pourChamp = d => { const x = new Date(d), z = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}T${z(x.getHours())}:${z(x.getMinutes())}`; };
  const arrondi = d => { const x = new Date(d); x.setSeconds(0, 0); x.setMinutes(Math.ceil(x.getMinutes() / 5) * 5); return x; };
  function heureProposee(jour) {
    const d = jour ? new Date(jour) : new Date(Date.now() + 864e5); d.setHours(18, 0, 0, 0);
    return d.getTime() > Date.now() + 6e5 ? d : arrondi(Date.now() + 36e5);
  }
  function lireDate(champ) {
    const d = new Date(champ.value);
    if (!champ.value || isNaN(d)) throw new Error('Choisissez la date et l’heure.');
    const x = arrondi(d);
    if (x.getTime() <= Date.now()) throw new Error('Choisissez une date à venir.');
    return x.toISOString();
  }
  function champSortie(nomSection, x, quand) {
    const el = document.createElement('div'), depart = quand ? 'date' : !x || publie(x) ? 'ligne' : prevu(x) ? 'date' : 'brouillon'; el.className = 'deux champ-sortie';
    el.innerHTML = `<div class="champ"><label for="sortieChoix">Mise en ligne</label><select id="sortieChoix"><option value="ligne">En ligne</option><option value="date">À une date précise</option><option value="brouillon">Brouillon, non visible</option></select></div>
      <div class="champ" id="sortieZone"><label for="sortieDate">Date et heure</label><input type="datetime-local" id="sortieDate" step="300"></div>
      <label class="case-sortie" id="sortieSuite" hidden><input type="checkbox" checked><span></span></label>`;
    const choix = el.querySelector('#sortieChoix'), date = el.querySelector('#sortieDate'), zone = el.querySelector('#sortieZone'), suite = el.querySelector('#sortieSuite');
    choix.value = depart; date.value = pourChamp(quand || (x && prevu(x) ? x.publier_le : heureProposee())); date.min = pourChamp(Date.now());
    const initiale = date.value, change = () => choix.value !== (!x || publie(x) ? 'ligne' : prevu(x) ? 'date' : 'brouillon') || (choix.value === 'date' && (!x || !prevu(x) || date.value !== pourChamp(x.publier_le)));
    const videos = () => {
      if (nomSection !== 'playlists' || !x || !change()) return [];
      const m = choix.value === 'date' ? new Date(date.value).getTime() : 0, suit = v => prevu(v) && v.publier_le === x.publier_le;
      return etat.A.videos.filter(v => v.playlist === x.id && (choix.value === 'ligne' ? !publie(v) && (!prevu(v) || suit(v)) : choix.value === 'brouillon' ? publie(v) || suit(v) : publie(v) || !prevu(v) || suit(v) || Date.parse(v.publier_le) < m));
    };
    const maj = () => { zone.hidden = choix.value !== 'date'; const n = videos().length; suite.hidden = !n; suite.querySelector('span').textContent = n > 1 ? `Appliquer aussi à ses ${n} vidéos` : 'Appliquer aussi à sa vidéo'; };
    choix.onchange = date.onchange = date.oninput = maj; maj();
    const poser = (y, q) => { if (choix.value === 'ligne') { delete y.publie; delete y.publier_le; } else { y.publie = false; if (q) y.publier_le = q; else delete y.publier_le; } };
    return { el, lire(cible) {
      const garde = choix.value === 'date' && x && prevu(x) && date.value === initiale && !quand, q = choix.value === 'date' ? (garde ? x.publier_le : lireDate(date)) : null;
      const p = nomSection === 'videos' && q && etat.A.playlists.find(y => y.id === cible.playlist);
      if (p && !publie(p) && (!prevu(p) || Date.parse(p.publier_le) > Date.parse(q))) throw new Error(prevu(p) ? `La formation « ${p.titre} » sort le ${dateHeure(p.publier_le)} : choisissez cette date ou plus tard.` : `La formation « ${p.titre} » est en brouillon : mettez-la en ligne ou programmez-la d’abord.`);
      const l = suite.querySelector('input').checked ? videos() : [], retirer = q && x && etat.base.A[SECTIONS[nomSection].cle].some(y => y.id === x.id && publie(y)) && publie(x);
      return { quand: q, accepter: () => !retirer || confirm(`« ${cible.titre} » est déjà en ligne.\nLe retirer du site jusqu’au ${dateHeure(q)} ?`), appliquer: y => { poser(y, q); l.forEach(v => poser(v, q)); } };
    } };
  }
  function fenetreSortie(nomSection, index, quand) {
    const l = etat.A[SECTIONS[nomSection].cle], x = l[index]; let c = null;
    ouvrirFenetre('Programmer « ' + x.titre + ' »', '', () => {
      const choix = c.lire(x);
      if (!choix.accepter()) throw new Error('Rien n’a été changé.');
      choix.appliquer(x); majEtat(); afficher();
      toast(choix.quand ? 'Prévu pour le ' + dateHeure(choix.quand) + '. Appuyez sur « Publier » pour enregistrer.' : 'Appuyez sur « Publier » pour enregistrer.', 5000);
    });
    c = champSortie(nomSection, x, quand || (prevu(x) ? null : heureProposee())); $('fenetreCorps').appendChild(c.el); $('sortieDate').focus();
  }
  const nomVideo = id => (etat.A.videos.find(v => v.id === id) || { titre: id || '—' }).titre;
  const nomFormation = id => (etat.A.playlists.find(p => p.id === id) || { titre: id ? id : 'Hors formation' }).titre;
  const nomTheme = id => (etat.A.categories.find(c => c.id === id) || { titre: '—' }).titre;
  const dateCourte = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dateHeure = d => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const urlVideo = id => SITE + 'academy.html#video-' + encodeURIComponent(id || '');
  async function toutes(table, cols, ordre, montant) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      let q = etat.sb.from(table).select(cols);
      if (ordre) q = q.order(ordre, { ascending: !!montant });
      const { data, error } = await q.range(i, i + 999);
      if (error) throw error;
      out.push(...(data || []));
      if (!data || data.length < 1000) return out;
    }
  }
  async function compter(table, filtre) {
    try { const q = etat.sb.from(table).select('*', { count: 'exact', head: true }), r = await (filtre ? filtre(q) : q); return r.error ? null : r.count || 0; } catch (e) { return null; }
  }
  const panne = (z, e) => { if (z.isConnected) z.innerHTML = `<div class="carte"><p class="erreur" role="alert">${echap(messageErreur(e))}</p></div>`; };

  const PAGES = {
    accueil: { titre: 'Vue générale', icone: 'grille', desc: 'L’activité de Yousfi Academy en un coup d’œil.', rendu: afficherAccueil },
    cours: { groupe: 'Contenu', titre: 'Gestion des cours', court: 'Cours', icone: 'cours', desc: 'Créez les formations, classez-les par thème et validez les avis.', onglets: [
      ['formations', 'Formations', z => pageListe(z, 'playlists')], ['themes', 'Thèmes', z => pageListe(z, 'categories')], ['avis', 'Avis des étudiants', afficherAvis, 'avis']] },
    videos: { titre: 'Gestion des vidéos', court: 'Vidéos', icone: 'video', desc: 'Ajoutez, modifiez et ordonnez les leçons vidéo.', onglets: [
      ['liste', 'Toutes les vidéos', z => pageListe(z, 'videos')], ['youtube', 'Synchronisation YouTube', pageYoutube]] },
    documents: { titre: 'Documents PDF', icone: 'pdf', desc: 'Gérez les fiches et les ressources des formations.', rendu: z => pageDocuments(z) },
    quiz: { titre: 'Exercices et quiz', icone: 'quiz', desc: 'Notes de cours, questions des vidéos et points difficiles.', onglets: [
      ['notes', 'Notes et quiz', z => pageListe(z, 'notes')], ['videos', 'Quiz des vidéos', pageQuizVideos], ['difficiles', 'Questions les plus ratées', statsQuiz]] },
    hub: { titre: 'Mechanical Hub', icone: 'hub', desc: 'Les espaces du Hub et les modèles 3D du portfolio.', onglets: [
      ['espaces', 'Vue d’ensemble', pageHub], ['modeles', 'Modèles 3D', pageModeles]] },
    reels: { titre: 'Shorts / Reels', icone: 'reel', desc: 'Les vidéos verticales affichées dans le Hub.', rendu: z => pageListe(z, 'reels') },
    calendrier: { titre: 'Calendrier de contenu', court: 'Calendrier', icone: 'calendrier', desc: 'Les sorties de vidéos, de formations et de reels, et vos notifications, mois par mois.', rendu: z => agenda.calendrier(z) },
    utilisateurs: { groupe: 'Communauté', titre: 'Gestion des utilisateurs', court: 'Utilisateurs', icone: 'membres', desc: 'Retrouvez un compte, suivez sa progression et gérez son accès.', rendu: pageUtilisateurs },
    createurs: { titre: 'Gestion des créateurs', court: 'Créateurs', icone: 'createur', desc: 'Candidatures, leçons proposées et accès des enseignants.', onglets: [
      ['candidatures', 'Candidatures', z => afficherEnseignants(z, 'candidatures'), 'candidatures'], ['lecons', 'Leçons à valider', z => afficherEnseignants(z, 'lecons'), 'lecons'],
      ['comptes', 'Comptes créateurs', z => afficherEnseignants(z, 'comptes')], ['traitees', 'Leçons traitées', z => afficherEnseignants(z, 'traitees')]] },
    certifications: { titre: 'Certifications', icone: 'certif', desc: 'Le registre des certificats délivrés.', rendu: afficherCertificats },
    messages: { titre: 'Messages et questions', court: 'Messages', icone: 'message', desc: 'Répondez aux étudiants, modérez et envoyez des annonces.', onglets: [
      ['questions', 'Questions', pageQuestions, 'questions'], ['signalees', 'Questions signalées', pageSignalements, 'signalements'], ['messagerie', 'Messagerie signalée', pageSigMsg, 'messagerie'], ['annonces', 'Notifications', pageAnnonces]] },
    statistiques: { groupe: 'Pilotage', titre: 'Statistiques et analyses', court: 'Statistiques', icone: 'stats', desc: 'Fréquentation, visionnage, résultats et visites par puce NFC.', onglets: [
      ['etudiants', 'Étudiants', statsEtudiants], ['videos', 'Vidéos', statsVideos], ['quiz', 'Quiz', statsQuiz], ['bilan', 'Bilan du mois', z => agenda.bilan(z)], ['nfc', 'Puce NFC et QR code', afficherNfc]] },
    parametres: { titre: 'Paramètres', icone: 'reglages', desc: 'Réglages du site, sauvegarde et suivi technique.', onglets: [
      ['general', 'Général', pageGeneral], ['sauvegarde', 'Sauvegarde', pageSauvegarde], ['erreurs', 'Erreurs récentes', afficherErreurs, 'erreurs']] },
    profil: { titre: 'Profil administrateur', icone: 'profil', desc: 'Votre compte, votre présentation publique et votre sécurité.', onglets: [
      ['presentation', 'Présentation publique', z => afficherReglages(z, r => !/^config\.ia\./.test(r.cle || '') && r.groupe !== 'Professeur IA')], ['securite', 'Compte et sécurité', pageSecurite]] }
  };
  const ANCIENNES = { enseignants: 'createurs', avis: 'cours/avis', playlists: 'cours', categories: 'cours/themes', notes: 'quiz', reglages: 'parametres' };
  const COMPTEURS = { cours: ['avis'], createurs: ['candidatures', 'lecons'], messages: ['questions', 'signalements', 'messagerie'], parametres: ['erreurs'] };
  const nb = k => etat.nb[k] || 0;

  function lireRoute() {
    const h = decodeURIComponent(location.hash.slice(1)), [s, o] = (ANCIENNES[h] || h).split('/');
    etat.section = Object.prototype.hasOwnProperty.call(PAGES, s) ? s : 'accueil';
    const P = PAGES[etat.section];
    etat.onglet = P.onglets ? ((P.onglets.find(x => x[0] === o) || P.onglets[0])[0]) : '';
  }
  function afficherMenu() {
    if (!etat.A) return;
    const menu = $('menu'), y = menu.scrollTop;
    menu.innerHTML = Object.entries(PAGES).map(([id, P]) => {
      const n = (COMPTEURS[id] || []).reduce((a, k) => a + nb(k), 0), t = P.court || P.titre, actif = etat.section === id;
      return `${P.groupe ? `<div class="titre-groupe"><span>${echap(P.groupe)}</span></div>` : ''}<a href="#${id}" class="${actif ? 'actif' : ''}"${actif ? ' aria-current="page"' : ''} title="${echap(t)}">${ico(P.icone)}<span class="menu-nom">${echap(t)}</span>${n ? `<span class="compteur" aria-label="${n} à traiter">${n > 99 ? '99+' : n}</span>` : ''}</a>`;
    }).join('') + `<button type="button" class="replier" id="replier" aria-label="Réduire le menu" title="Réduire le menu" aria-pressed="${document.documentElement.hasAttribute('data-menu-reduit')}">${ico('replier')}<span class="menu-nom">Réduire le menu</span></button>`;
    menu.scrollTop = y;
    document.querySelectorAll('[data-compteur]').forEach(x => { const n = nb(x.dataset.compteur); x.textContent = n; x.hidden = !n; });
  }
  function afficher() {
    lireRoute(); afficherMenu();
    const P = PAGES[etat.section], vue = etat.section + '/' + etat.onglet, meme = etat.vue === vue, y = window.scrollY, c = $('contenu');
    etat.vue = vue;
    const O = P.onglets && P.onglets.find(x => x[0] === etat.onglet), page = document.createElement('div');
    page.className = 'page-admin';
    page.innerHTML = `<header class="entete"><div><h1 tabindex="-1">${echap(P.titre)}</h1><p class="entete-desc">${echap(P.desc)}</p></div><div class="droite" id="actionsPage"></div></header>
      ${P.onglets ? `<nav class="onglets" aria-label="${echap(P.titre)}">${P.onglets.map(([id, t, , k]) => `<a href="#${etat.section}/${id}"${id === etat.onglet ? ' class="actif" aria-current="page"' : ''}>${echap(t)}${k ? `<span class="compteur" data-compteur="${k}"${nb(k) ? '' : ' hidden'}>${nb(k)}</span>` : ''}</a>`).join('')}</nav>` : ''}<div class="corps-page"></div>`;
    if (meme) c.style.minHeight = c.offsetHeight + 'px';
    c.replaceChildren(page);
    document.title = (P.court || P.titre) + ' · Yousfi Admin';
    const zone = page.querySelector('.corps-page');
    zone.innerHTML = attente();
    Promise.resolve().then(() => (O ? O[2] : P.rendu)(zone)).catch(e => panne(zone, e)).finally(() => { if (zone.isConnected) c.style.minHeight = ''; });
    rattraper();
    window.scrollTo(0, meme ? y : 0);
    const actif = page.querySelector('.onglets .actif'); if (actif && !meme) actif.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  const aller = r => { if (location.hash === '#' + r) afficher(); else location.hash = r; };
  const actionPage = html => { $('actionsPage').innerHTML = html; };

  async function actualiserCompteurs() {
    const [avis, a, b, lecons, questions, signalements, erreurs, msg] = await Promise.all([
      compter('avis_formations', q => q.eq('statut', 'attente')), compter('demandes_professeurs', q => q.eq('statut', 'demande')), compter('enseignants', q => q.eq('statut', 'demande')),
      compter('propositions_lecons', q => q.eq('statut', 'attente')), compter('questions', q => q.is('reponse', null)), compter('signalements'), compter('erreurs_client'),
      etat.sb.rpc('admin_signalements_messages').then(r => (r.data || []).filter(s => s.statut === 'ouvert').length, () => null)]);
    etat.nb = { avis, candidatures: a == null && b == null ? null : (a || 0) + (b || 0), lecons, questions, signalements, erreurs, messagerie: msg };
    afficherMenu();
  }

  function etatLigne(nomSection, x) {
    const S = SECTIONS[nomSection], orig = (etat.base.A[S.cle] || []).find(b => b.id === x.id);
    const b = S.brouillon ? (publie(x) ? badge('Publié', 'ok') : prevu(x) ? badge('Prévu le ' + dateHeure(x.publier_le), 'info') : badge('Brouillon', 'attente')) : '';
    return b + (!orig ? ' ' + badge('Nouveau', 'info') : JSON.stringify(orig) !== JSON.stringify(x) ? ' ' + badge('Modifié', 'info') : S.brouillon ? '' : badge('En ligne', 'ok'));
  }
  const estModifie = (S, x) => { const o = (etat.base.A[S.cle] || []).find(b => b.id === x.id); return !o || JSON.stringify(o) !== JSON.stringify(x); };
  const VOIR = { videos: x => 'video-' + x.id, playlists: x => 'playlist-' + x.id, notes: x => 'note-' + x.id, reels: x => 'reel-' + x.id, documents: () => 'documents' };
  const COLONNES = {
    videos: [{ titre: 'Formation', cellule: v => echap(nomFormation(v.playlist)), tri: v => nomFormation(v.playlist) }, { titre: 'Niveau', cellule: v => echap(v.niveau || '—'), tri: v => NIVEAUX.indexOf(v.niveau) }, { titre: 'Durée', cellule: v => echap(v.duree || '—'), tri: v => (v.duree || '0').split(':').reduce((a, n) => a * 60 + (+n || 0), 0), classe: 'num' }, { titre: 'Quiz', cellule: v => (v.quiz || []).length || '—', tri: v => (v.quiz || []).length, classe: 'num' }],
    playlists: [{ titre: 'Thème', cellule: p => echap(nomTheme(p.categorie)), tri: p => nomTheme(p.categorie) }, { titre: 'Langue', cellule: p => echap((LANGUES_COURS.find(l => l[0] === (p.langue || 'fr')) || ['', '—'])[1]), tri: p => p.langue || 'fr' }, { titre: 'Vidéos', cellule: p => etat.A.videos.filter(v => v.playlist === p.id).length, tri: p => etat.A.videos.filter(v => v.playlist === p.id).length, classe: 'num' }],
    documents: [{ titre: 'Thème', cellule: d => echap(nomTheme(d.categorie)), tri: d => nomTheme(d.categorie) }, { titre: 'Formation', cellule: d => d.playlist ? echap(nomFormation(d.playlist)) : '—', tri: d => d.playlist ? nomFormation(d.playlist) : '' }, { titre: 'Pages', cellule: d => d.pages || '—', tri: d => +d.pages || 0, classe: 'num' }],
    notes: [{ titre: 'Thème', cellule: n => echap(nomTheme(n.categorie)), tri: n => nomTheme(n.categorie) }, { titre: 'Lecture', cellule: n => (n.lecture || '?') + ' min', tri: n => +n.lecture || 0, classe: 'num' }, { titre: 'Questions', cellule: n => (n.quiz || []).length, tri: n => (n.quiz || []).length, classe: 'num' }],
    reels: [{ titre: 'Thème', cellule: r => r.categorie ? echap(nomTheme(r.categorie)) : '—', tri: r => r.categorie ? nomTheme(r.categorie) : '' }, { titre: 'Date', cellule: r => r.date ? dateCourte(r.date + 'T12:00') : '—', tri: r => r.date || '' }, { titre: 'Durée', cellule: r => echap(r.duree || '—'), tri: r => r.duree || '', classe: 'num' }],
    categories: [{ titre: 'Formations', cellule: c => etat.A.playlists.filter(x => x.categorie === c.id).length, tri: c => etat.A.playlists.filter(x => x.categorie === c.id).length, classe: 'num' }, { titre: 'Vidéos', cellule: c => etat.A.videos.filter(x => x.categorie === c.id).length, tri: c => etat.A.videos.filter(x => x.categorie === c.id).length, classe: 'num' }, { titre: 'Fiches', cellule: c => etat.A.documents.filter(x => x.categorie === c.id).length, tri: c => etat.A.documents.filter(x => x.categorie === c.id).length, classe: 'num' }]
  };
  function pageListe(c, nomSection) {
    const S = SECTIONS[nomSection], l = etat.A[S.cle] = etat.A[S.cle] || [], filtres = [];
    if (nomSection === 'videos') filtres.push({ cle: 'formation', label: 'Formation', ordre: true, options: [['', 'Toutes les formations']].concat(etat.A.playlists.map(p => [p.id, p.titre]), [['__hors__', 'Hors formation']]), test: (x, v) => (x.playlist || '__hors__') === v });
    if (/^(playlists|documents|notes|reels)$/.test(nomSection)) filtres.push({ cle: 'theme', label: 'Thème', options: [['', 'Tous les thèmes']].concat(optCategories()), test: (x, v) => x.categorie === v });
    if (nomSection === 'videos') filtres.push({ cle: 'niveau', label: 'Niveau', options: [['', 'Tous les niveaux']].concat(NIVEAUX.map(n => [n, n])), test: (x, v) => x.niveau === v });
    filtres.push({ cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts']].concat(S.brouillon ? [['publie', 'Publiés'], ['prevu', 'Programmés'], ['brouillon', 'Brouillons']] : [], [['modifie', 'Non publiés ou modifiés']]), test: (x, v) => v === 'publie' ? publie(x) : v === 'prevu' ? prevu(x) : v === 'brouillon' ? !publie(x) && !prevu(x) : estModifie(S, x) });
    actionPage(`<button type="button" class="btn btn-principal" id="ajouter">${ico('plus')}Ajouter ${echap(S.singulier)}</button>`);
    $('ajouter').onclick = () => editer(nomSection, null);
    const rang = new Map(l.map((x, i) => [x, i]));
    tableau(c, {
      id: nomSection, lignes: l, filtres, icone: S.ic, nom: S.nom, noms: S.noms, vide: 'Rien pour l’instant. Utilisez le bouton « Ajouter ».',
      texte: x => [x.titre, x.id, x.description, x.resume, nomSection === 'videos' ? nomFormation(x.playlist) : '', x.module].join(' '),
      surFiltre: (k, v) => { if (k === 'formation') etat.filtre = v === '__hors__' ? '' : v; },
      colonnes: [{ titre: 'Titre', cellule: x => `<div class="cellule-titre">${S.vignette(x)}<b>${echap(x.titre)}</b></div>`, tri: x => x.titre, classe: 'col-titre' }].concat(COLONNES[nomSection], [{ titre: 'Statut', cellule: x => etatLigne(nomSection, x), tri: x => publie(x) ? 2 : prevu(x) ? 1 : 0 }]),
      actions: (x, libre) => { const i = rang.get(x), d = `data-sec="${nomSection}" data-i="${i}"`; return (VOIR[nomSection] && publie(x) ? lienIco('lien', 'Voir sur le site', SITE + 'academy.html#' + VOIR[nomSection](x)) : '')
        + btnIco('haut', 'Monter', `data-agir="monter" ${d}${libre ? '' : ' disabled'}`) + btnIco('bas', 'Descendre', `data-agir="descendre" ${d}${libre ? '' : ' disabled'}`)
        + (S.brouillon ? btnIco(publie(x) ? 'masquer' : 'oeil', publie(x) ? 'Retirer du site' : 'Publier', `data-agir="statut" ${d}`) + (publie(x) ? '' : btnIco('horloge', prevu(x) ? 'Changer la date de sortie' : 'Programmer la sortie', `data-agir="sortie" ${d}`)) : '')
        + btnIco('crayon', 'Modifier', `data-agir="editer" ${d}`) + btnIco('poubelle', 'Supprimer', `data-agir="supprimer" ${d}`, 'danger'); }
    });
  }
  function changerStatut(nomSection, index) {
    const S = SECTIONS[nomSection], x = etat.A[S.cle][index], montrer = !publie(x);
    const suite = nomSection === 'playlists' ? etat.A.videos.filter(v => v.playlist === x.id && publie(v) !== montrer) : [];
    if (suite.length && !confirm(montrer ? `Remettre aussi ses ${suite.length} vidéo(s) en ligne ?\nAnnuler ne change rien.` : `Retirer « ${x.titre} » et ses ${suite.length} vidéo(s) du site ?\nRien n’est supprimé.`)) return;
    [x].concat(suite).forEach(y => { if (montrer) delete y.publie; else y.publie = false; delete y.publier_le; });
    majEtat(); afficher(); toast(montrer ? 'Sera en ligne après publication.' : 'Sera retiré du site après publication.');
  }

  function pageDocuments(c) {
    const aMigrer = etat.A.documents.filter(d => /^documents\//.test(d.fichier || ''));
    c.innerHTML = (aMigrer.length ? `<div class="carte"><h2>Fiches PDF à protéger</h2><button type="button" class="btn btn-principal" id="migrerFiches">Protéger les ${aMigrer.length} fiches</button><ol class="journal" id="journalFiches"></ol></div>` : '') + '<div class="zone-liste"></div>';
    pageListe(c.querySelector('.zone-liste'), 'documents');
    const mig = $('migrerFiches'); if (mig) mig.onclick = () => migrerFiches(aMigrer, mig);
  }
  function pageQuizVideos(c) {
    const rang = new Map(etat.A.videos.map((x, i) => [x, i]));
    tableau(c, { id: 'quiz-videos', lignes: etat.A.videos, icone: 'quiz', nom: 'vidéo', noms: 'vidéos', texte: v => v.titre + ' ' + nomFormation(v.playlist) + ' ' + (v.quiz || []).map(q => q.q).join(' '),
      filtres: [{ cle: 'quiz', label: 'Quiz', options: [['', 'Avec ou sans quiz'], ['avec', 'Avec quiz'], ['sans', 'Sans quiz']], test: (v, f) => !!(v.quiz || []).length === (f === 'avec') },
        { cle: 'formation', label: 'Formation', options: [['', 'Toutes les formations']].concat(etat.A.playlists.map(p => [p.id, p.titre])), test: (v, f) => v.playlist === f }],
      colonnes: [{ titre: 'Vidéo', cellule: v => `<b>${echap(v.titre)}</b>`, tri: v => v.titre, classe: 'col-titre' }, { titre: 'Formation', cellule: v => echap(nomFormation(v.playlist)), tri: v => nomFormation(v.playlist) },
        { titre: 'Questions', cellule: v => (v.quiz || []).length || '0', tri: v => (v.quiz || []).length, classe: 'num' }, { titre: 'Statut', cellule: v => (v.quiz || []).length ? badge('Quiz prêt', 'ok') : badge('Sans quiz', 'attente'), tri: v => (v.quiz || []).length ? 1 : 0 }],
      actions: v => btnIco('crayon', 'Modifier le quiz', `data-agir="quiz" data-sec="videos" data-i="${rang.get(v)}"`) });
  }

  async function pageUtilisateurs(c) {
    const [profils, rangs, roles, ens] = await Promise.all([toutes('profils', 'id,nom,cree_le,desactive_le', 'cree_le'), toutes('classement', 'user_id,xp,niveau', 'user_id').catch(() => []), toutes('roles_utilisateurs', 'user_id,role', 'user_id'), toutes('enseignants', 'user_id,statut', 'user_id')]);
    if (!c.isConnected) return;
    const xp = new Map(rangs.map(x => [x.user_id, x])), admins = new Set(roles.filter(r => r.role === 'admin').map(r => r.user_id)), profs = new Set(ens.filter(e => e.statut === 'actif').map(e => e.user_id));
    const role = p => admins.has(p.id) ? 'admin' : profs.has(p.id) ? 'createur' : 'etudiant', ROLES = { admin: ['Administrateur', 'or'], createur: ['Créateur', 'info'], etudiant: ['Étudiant', 'neutre'] };
    tableau(c, { id: 'utilisateurs', lignes: profils, icone: 'membres', nom: 'compte', noms: 'comptes', vide: 'Aucun compte.', texte: p => p.nom + ' ' + ROLES[role(p)][0],
      filtres: [{ cle: 'role', label: 'Rôle', options: [['', 'Tous les rôles'], ['etudiant', 'Étudiants'], ['createur', 'Créateurs'], ['admin', 'Administrateurs']], test: (p, v) => role(p) === v }, { cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts'], ['actif', 'Actifs'], ['suspendu', 'Suspendus']], test: (p, v) => !!p.desactive_le === (v === 'suspendu') }],
      colonnes: [{ titre: 'Nom', cellule: p => `<div class="cellule-titre">${avatar(p.nom)}<b>${echap(p.nom || 'Sans nom')}</b></div>`, tri: p => p.nom, classe: 'col-titre' }, { titre: 'Rôle', cellule: p => badge(...ROLES[role(p)]), tri: p => role(p) },
        { titre: 'Niveau', cellule: p => xp.has(p.id) ? xp.get(p.id).niveau : '—', tri: p => xp.has(p.id) ? xp.get(p.id).niveau : 0, classe: 'num' }, { titre: 'XP', cellule: p => xp.has(p.id) ? xp.get(p.id).xp.toLocaleString('fr-FR') : '—', tri: p => xp.has(p.id) ? xp.get(p.id).xp : 0, classe: 'num' },
        { titre: 'Inscription', cellule: p => dateCourte(p.cree_le), tri: p => p.cree_le }, { titre: 'Statut', cellule: p => p.desactive_le ? badge('Suspendu', 'ko') : badge('Actif', 'ok'), tri: p => p.desactive_le ? 1 : 0 }],
      actions: p => btnIco('oeil', 'Voir la progression', `data-membre-voir="${echap(p.id)}"`) + lienIco('profil', 'Ouvrir le profil', SITE + 'academy.html#profil-' + encodeURIComponent(p.id))
        + (role(p) === 'admin' ? '' : lienIco('message', 'Envoyer un message', SITE + 'academy.html#messages-u-' + encodeURIComponent(p.id)) + btnIco(p.desactive_le ? 'valide' : 'suspendre', p.desactive_le ? 'Réactiver le compte' : 'Suspendre le compte', `data-membre-acces="${echap(p.id)}"`, p.desactive_le ? '' : 'danger')),
      apres: z => {
        z.querySelectorAll('[data-membre-voir]').forEach(b => { b.onclick = () => ficheMembre(profils.find(p => p.id === b.dataset.membreVoir), xp); });
        z.querySelectorAll('[data-membre-acces]').forEach(b => { b.onclick = async () => {
          const p = profils.find(x => x.id === b.dataset.membreAcces), off = !p.desactive_le;
          if (!confirm(off ? `Suspendre le compte de ${p.nom || 'ce membre'} ?\nIl ne pourra plus utiliser la messagerie et disparaîtra de la recherche.` : `Réactiver le compte de ${p.nom || 'ce membre'} ?`)) return;
          b.disabled = true; const r = await etat.sb.rpc('admin_desactiver_compte', { p_user: p.id, p_desactiver: off }); b.disabled = false;
          if (r.error) { alert(messageErreur(r.error)); return; }
          toast(off ? 'Compte suspendu.' : 'Compte réactivé.'); if (c.isConnected) pageUtilisateurs(c);
        }; });
      } });
  }
  async function ficheMembre(p, xp) {
    ouvrirFenetre(p.nom || 'Membre', attente(), null);
    const corps = $('fenetreCorps').firstElementChild, sb = etat.sb;
    const [vues, questions, certs] = await Promise.all([compter('progression_videos', q => q.eq('user_id', p.id)), compter('questions', q => q.eq('user_id', p.id)), sb.from('certificats').select('id,formation,delivre_le,revoque').eq('user_id', p.id).order('delivre_le', { ascending: false })]);
    if (!corps.isConnected) return;
    const x = xp.get(p.id), tuile = (n, t) => `<div class="tuile"><b>${n == null ? '—' : n}</b><span>${t}</span></div>`;
    $('fenetreCorps').innerHTML = `<div class="tuiles">${tuile(x && x.niveau, 'niveau')}${tuile(x && x.xp.toLocaleString('fr-FR'), 'XP')}${tuile(vues, 'vidéos terminées')}${tuile(questions, 'questions posées')}</div>
      <p><b>Inscription :</b> ${dateCourte(p.cree_le)}</p>${p.desactive_le ? `<p>${badge('Suspendu', 'ko')} depuis le ${dateCourte(p.desactive_le)}</p>` : ''}
      <h3>Certificats</h3>${(certs.data || []).length ? `<ul class="fil">${certs.data.map(k => `<li><a href="${SITE}verifier.html?id=${encodeURIComponent(k.id)}" target="_blank" rel="noopener">${echap(k.formation)}</a><small>${dateCourte(k.delivre_le)}${k.revoque ? ' · révoqué' : ''}</small></li>`).join('')}</ul>` : '<p>Aucun certificat.</p>'}`;
  }

  async function pageQuestions(c) {
    const sb = etat.sb, [r, actifs] = await Promise.all([sb.from('questions').select('id,auteur,texte,reponse,video_id,cree_le').order('cree_le', { ascending: false }).limit(500), sb.from('enseignants').select('user_id,profils(nom)').eq('statut', 'actif')]);
    if (r.error) throw r.error; if (!c.isConnected) return;
    const prof = q => { const v = etat.A.videos.find(x => x.id === q.video_id), e = v && v.enseignant && (actifs.data || []).find(x => x.user_id === v.enseignant); return e ? 'Envoyée à ' + ((e.profils && e.profils.nom) || 'l’enseignant') : 'À répondre'; };
    tableau(c, { id: 'questions', lignes: r.data, icone: 'message', nom: 'question', noms: 'questions', vide: 'Aucune question pour le moment.', texte: q => [q.auteur, q.texte, q.reponse, nomVideo(q.video_id)].join(' '),
      filtres: [{ cle: 'statut', label: 'Statut', options: [['', 'Toutes les questions'], ['attente', 'Sans réponse'], ['repondu', 'Répondues']], test: (q, v) => !!q.reponse === (v === 'repondu') }],
      colonnes: [{ titre: 'Étudiant', cellule: q => `<b>${echap(q.auteur || 'Étudiant')}</b>`, tri: q => q.auteur }, { titre: 'Question', cellule: q => `<div class="texte-coupe">${echap(q.texte)}</div>`, classe: 'col-large' }, { titre: 'Vidéo', cellule: q => `<a href="${urlVideo(q.video_id)}" target="_blank" rel="noopener">${echap(nomVideo(q.video_id))}</a>`, tri: q => nomVideo(q.video_id) }, { titre: 'Date', cellule: q => dateHeure(q.cree_le), tri: q => q.cree_le }, { titre: 'Statut', cellule: q => q.reponse ? badge('Répondue', 'ok') : badge(prof(q), 'attente'), tri: q => q.reponse ? 1 : 0 }],
      actions: q => `<button type="button" class="btn btn-petit${q.reponse ? '' : ' btn-principal'}" data-q-repondre="${echap(q.id)}">${q.reponse ? 'Modifier' : 'Répondre'}</button>` + btnIco('poubelle', 'Supprimer la question', `data-q-suppr="${echap(q.id)}"`, 'danger'),
      apres: z => {
        const de = id => r.data.find(q => String(q.id) === id);
        z.querySelectorAll('[data-q-repondre]').forEach(b => { b.onclick = () => { const q = de(b.dataset.qRepondre);
          ouvrirFenetre('Répondre à ' + (q.auteur || 'un étudiant'), `<blockquote class="citation">${echap(q.texte)}</blockquote><label class="champ"><span class="lib">Votre réponse</span><textarea name="reponse" rows="6" maxlength="2000">${echap(q.reponse || '')}</textarea></label>`, async f => {
            const t = f.elements.reponse.value.trim(); if (!t && !q.reponse) throw new Error('Écrivez une réponse.');
            const u = await sb.from('questions').update({ reponse: t || null }).eq('id', q.id).select('id'); if (u.error) throw u.error; if (!u.data.length) throw new Error('Cette question n’existe plus.');
            toast(t ? 'Réponse envoyée.' : 'Réponse retirée.'); if (c.isConnected) pageQuestions(c); actualiserCompteurs();
          }, 'Envoyer la réponse'); }; });
        z.querySelectorAll('[data-q-suppr]').forEach(b => { b.onclick = async () => { const q = de(b.dataset.qSuppr); if (!confirm('Supprimer définitivement cette question ?\n\n' + q.texte.slice(0, 160))) return; const u = await sb.from('questions').delete().eq('id', q.id); if (u.error) alert(messageErreur(u.error)); if (c.isConnected) pageQuestions(c); actualiserCompteurs(); }; });
      } });
  }
  async function pageSignalements(c) { c.innerHTML = '<div id="carteSignalements"><ul class="cartes-liste" id="signalements"></ul></div>'; return afficherSignalements(); }
  async function pageSigMsg(c) { c.innerHTML = '<div id="carteSigMsg"><ul class="cartes-liste" id="sigMsg"></ul></div>'; return afficherSigMsg(); }
  function pageAnnonces(c) {
    c.innerHTML = `<div class="deux-colonnes"><div class="carte"><h2>Nouvelle notification</h2>
        <form id="formAnnonce" class="pile formulaire">
          <label>Titre <input name="titre" maxlength="120" required placeholder="Ex. : Nouveau cours de thermique lundi !"></label>
          <label>Message (facultatif) <textarea name="texte" maxlength="1000" rows="3"></textarea></label>
          <label>En touchant la notification, ouvrir
            <select name="lien"><option value="">— rien —</option><option value="#accueil">l’accueil</option><option value="#playlists">les formations</option><option value="#reels">les reels</option><option value="#classement">le classement</option><option value="autre">une autre adresse (https://…)</option></select></label>
          <input name="autre" type="url" placeholder="https://…" aria-label="Adresse à ouvrir" hidden>
          <label>Garder en haut de l’accueil <select name="epingle"><option value="0">non</option><option value="1">1 jour</option><option value="3">3 jours</option><option value="7">7 jours</option><option value="30">30 jours</option></select></label>
          <button class="btn btn-principal" type="submit">${ico('envoyer')}Envoyer à tous les étudiants</button><p class="erreur" id="erreurAnnonce" role="alert" hidden></p>
        </form></div><div><div id="listePrevues"></div><div id="listeAnnonces">${attente()}</div></div></div>`;
    actionPage(`<button type="button" class="btn" id="prevoirAnnonce">${ico('horloge')}Programmer une notification</button>`);
    $('prevoirAnnonce').onclick = () => agenda.fenetreAnnonce(null);
    agenda.annoncesPrevues($('listePrevues'));
    return lierAnnonces();
  }

  function pageHub(c) {
    const reels = etat.A.reels || [], ligne = (i, t, s, n, liens) => `<article class="carte espace"><span class="espace-ic">${ico(i)}</span><div><h2>${t}</h2><p>${s}${n ? ' ' + n : ''}</p></div><div class="actions-ens">${liens}</div></article>`;
    const voir = h => `<a class="btn" href="${SITE}academy.html#${h}" target="_blank" rel="noopener">${ico('lien')}Voir sur le site</a>`;
    c.innerHTML = `<div class="grille-espaces">${ligne('reel', 'Shorts / Reels', badge('En ligne', 'ok'), reels.filter(publie).length + ' en ligne', '<a class="btn btn-principal" href="#reels">Gérer</a>' + voir('reels'))}
      ${ligne('jeu', 'Jeux de mécanique', badge('En ligne', 'ok'), '', voir('hub'))}
      ${ligne('cube', 'Modèles 3D du portfolio', badge('En ligne', 'ok'), '<span id="nbModeles"></span>', '<a class="btn btn-principal" href="#hub/modeles">Gérer</a>')}
      ${ligne('message', 'Podcasts', badge('Bientôt disponible', 'attente'), '', voir('hub'))}${ligne('video', 'Engineering Talks', badge('Bientôt disponible', 'attente'), '', voir('hub'))}</div>`;
    compter('modeles_cad', q => q.eq('publie', true)).then(n => { const z = $('nbModeles'); if (z && n != null) z.textContent = n + ' en ligne'; });
  }
  function pageModeles(c) {
    c.innerHTML = `<div class="carte" id="carteCao"><h2>Ajouter un modèle 3D</h2>
        <form id="formCao" class="pile formulaire">
          <label>Fichier STEP <input type="file" name="fichier" accept=".step,.stp,.STEP,.STP" required></label>
          <label>Titre <input name="titre" maxlength="120" required placeholder="Ex. : Réducteur à engrenages"></label>
          <label>Description (facultatif) <textarea name="description" maxlength="600" rows="2"></textarea></label>
          <div class="ligne-champs">
            <label>Logiciel <select name="logiciel"><option>SOLIDWORKS</option><option>CATIA V5</option><option>CATIA 3DEXPERIENCE</option><option>Fusion 360</option><option>Inventor</option><option>FreeCAD</option><option value="">—</option></select></label>
            <label>Finesse <select name="qualite"><option value="normale">Normale</option><option value="fine">Fine (plus lourd)</option><option value="brouillon">Légère</option></select></label>
          </div>
          <div><button class="btn btn-principal" type="submit">Convertir et prévisualiser</button></div>
          <p class="erreur" id="erreurCao" role="alert" hidden></p>
        </form>
        <div id="apercuCao" hidden><p id="infoCao"></p><div id="vueCao" class="cao-admin"></div>
          <p><button type="button" class="btn btn-principal" id="publierCao">Publier sur le portfolio</button> <button type="button" class="btn" id="annulerCao">Annuler</button></p></div></div>
      <div id="listeCao">${attente()}</div>`;
    return lierCao();
  }

  function pageGeneral(c) {
    const clair = document.documentElement.dataset.theme === 'light';
    c.innerHTML = `<div class="zone-reglages"></div><div class="carte"><h2>Apparence</h2><div class="choix-theme" role="group" aria-label="Apparence"><button type="button" class="btn" data-theme-choix="light" aria-pressed="${clair}">Mode clair</button><button type="button" class="btn" data-theme-choix="noir" aria-pressed="${!clair}">Mode sombre</button></div></div>
      <div class="carte"><h2>Accès rapides</h2><div class="liens-rapides"><a class="btn" href="${SITE}academy.html" target="_blank" rel="noopener">${ico('lien')}Voir le site</a>
        <a class="btn" href="https://supabase.com/dashboard/project/wqgnwbhwopzlwxnydgti" target="_blank" rel="noopener">${ico('lien')}Supabase</a><a class="btn" href="https://github.com/waladmr/wala-s_portfolio/actions" target="_blank" rel="noopener">${ico('lien')}GitHub</a><a class="btn" href="https://dash.cloudflare.com/" target="_blank" rel="noopener">${ico('lien')}Cloudflare</a></div></div>`;
    afficherReglages(c.querySelector('.zone-reglages'), r => /^config\.ia\./.test(r.cle || '') || r.groupe === 'Professeur IA');
    c.querySelectorAll('[data-theme-choix]').forEach(b => { b.onclick = () => { appliquerTheme(b.dataset.themeChoix === 'light'); c.querySelectorAll('[data-theme-choix]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
  }
  function pageSauvegarde(c) {
    c.innerHTML = `<div class="carte"><h2>Sauvegarde complète</h2><p>Un fichier JSON avec les contenus, les comptes et la progression.</p><button type="button" class="btn btn-principal" id="sauvegarde">${ico('telecharger')}Télécharger une sauvegarde</button></div>`;
    $('sauvegarde').onclick = sauvegarder;
  }
  function pageSecurite(c) {
    c.innerHTML = `<div class="carte"><h2>Compte</h2><div class="cellule-titre compte-carte">${avatar(etat.login)}<div><b>${echap(etat.login)}</b><p>${echap(etat.email)}</p></div></div><button type="button" class="btn" id="sortie2">${ico('sortie')}Déconnexion</button></div>
      <div class="carte" id="carte2fa"><h2>Vérification en deux étapes</h2><div id="zone2fa">${attente()}</div></div>`;
    $('sortie2').onclick = deconnecter;
    return afficher2fa();
  }

  const STATUTS_AVIS = { attente: 'À valider', publie: 'En ligne', refuse: 'Refusé' };
  async function afficherAvis(c) {
    const { data, error } = await etat.sb.from('avis_formations').select('*, profils(nom)').order('envoye_le', { ascending: false }).limit(1000);
    if (error) throw error; if (!c.isConnected) return;
    const nom = x => (x.profils && x.profils.nom) || 'Étudiant';
    tableau(c, { id: 'avis', lignes: data.slice().sort((a, b) => (b.statut === 'attente') - (a.statut === 'attente')), icone: 'etoile', nom: 'avis', noms: 'avis', vide: 'Aucun avis pour le moment.', texte: x => [nom(x), x.commentaire, nomFormation(x.playlist_id)].join(' '),
      filtres: [{ cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts']].concat(Object.entries(STATUTS_AVIS)), test: (x, v) => x.statut === v }, { cle: 'note', label: 'Note', options: [['', 'Toutes les notes'], ['5', '5 étoiles'], ['4', '4 étoiles'], ['3', '3 étoiles'], ['2', '2 étoiles'], ['1', '1 étoile']], test: (x, v) => String(x.note) === v }],
      colonnes: [{ titre: 'Étudiant', cellule: x => `<b>${echap(nom(x))}</b>`, tri: nom }, { titre: 'Note', cellule: x => `<span class="avis-note" role="img" aria-label="${x.note} sur 5">${'★'.repeat(x.note)}${'☆'.repeat(5 - x.note)}</span>`, tri: x => x.note }, { titre: 'Commentaire', cellule: x => x.commentaire ? `<div class="texte-libre">${echap(x.commentaire)}</div>` : '—', classe: 'col-large' }, { titre: 'Formation', cellule: x => `<a href="${SITE}academy.html#playlist-${encodeURIComponent(x.playlist_id)}" target="_blank" rel="noopener">${echap(nomFormation(x.playlist_id))}</a>`, tri: x => nomFormation(x.playlist_id) }, { titre: 'Date', cellule: x => dateCourte(x.envoye_le), tri: x => x.envoye_le }, { titre: 'Statut', cellule: x => badge(STATUTS_AVIS[x.statut], { attente: 'attente', publie: 'ok', refuse: 'ko' }[x.statut]), tri: x => x.statut }],
      actions: x => (x.statut !== 'publie' ? `<button type="button" class="btn btn-petit${x.statut === 'attente' ? ' btn-principal' : ''}" data-avis="${echap(x.id)}" data-avis-decider="publie">Publier</button>` : '') + (x.statut !== 'refuse' ? `<button type="button" class="btn btn-petit btn-danger" data-avis="${echap(x.id)}" data-avis-decider="refuse">${x.statut === 'attente' ? 'Refuser' : 'Masquer'}</button>` : ''),
      apres: z => z.querySelectorAll('[data-avis-decider]').forEach(b => { b.onclick = async () => {
        b.disabled = true; const r = await etat.sb.rpc('admin_avis_decider', { p_id: b.dataset.avis, p_statut: b.dataset.avisDecider }); b.disabled = false;
        if (r.error) { alert(r.error.code === 'YA107' ? 'Déjà traité. La liste est actualisée.' : messageErreur(r.error)); if (r.error.code !== 'YA107') return; }
        if (c.isConnected) afficherAvis(c); actualiserCompteurs();
      }; }) });
  }

  const STATUTS_ENS = { demande: 'Demande à étudier', actif: 'Enseignant', refuse: 'Demande refusée', retire: 'Accès retiré' };
  const STATUTS_LECON = { attente: 'À valider', a_corriger: 'Renvoyée pour correction', publiee: 'En ligne', refusee: 'Refusée' };
  const ERREURS_ENS = { YA103: 'Cette vidéo est déjà dans l’Académie.', YA104: 'Choisissez une formation : le thème proposé n’existe plus.', YA105: 'Le PDF de l’enseignant est introuvable.', YA107: 'Déjà traité. La page a été actualisée.', YA108: 'Écrivez une remarque pour l’enseignant.' };
  const STATUTS_PROF = { acceptee: 'Accepté, compte pas encore créé', inscrite: 'Compte créé', refusee: 'Demande refusée' };
  const erreurEns = e => e && e.captcha ? 'La vérification anti-robots n’a pas répondu. Attendez qu’elle soit cochée, puis réessayez.' : ERREURS_ENS[e && e.code] || messageErreur(e);
  async function afficherEnseignants(c, volet) {
    const sb = etat.sb;
    const [i, e, p] = await Promise.all([sb.from('demandes_professeurs').select('*').order('demandee_le', { ascending: false }).limit(200), sb.from('enseignants').select('*, profils(nom)').order('demande_le', { ascending: false }), sb.from('propositions_lecons').select('*, profils(nom)').order('envoyee_le', { ascending: false }).limit(200)]);
    if (i.error || e.error || p.error) throw i.error || e.error || p.error;
    if (!c.isConnected) return;
    const nom = x => (x.profils && x.profils.nom) || 'Membre', date = d => new Date(d).toLocaleDateString('fr-FR');
    const demandes = e.data.filter(x => x.statut === 'demande'), autres = e.data.filter(x => x.statut !== 'demande');
    const file = p.data.filter(x => x.statut === 'attente'), suivi = p.data.filter(x => x.statut !== 'attente');
    const candidats = i.data.filter(x => x.statut === 'demande'), invites = i.data.filter(x => x.statut !== 'demande' && x.statut !== 'inscrite');
    etat.nb.candidatures = candidats.length + demandes.length; etat.nb.lecons = file.length; afficherMenu();
    const lienMail = x => `<a href="mailto:${encodeURIComponent(x.email)}">${echap(x.email)}</a>`;
    const profil = id => `${SITE}academy.html#profil-${encodeURIComponent(id)}`;
    const lecon = x => `<article class="lecon-attente" data-lecon="${echap(x.id)}">
        <a href="https://www.youtube.com/watch?v=${echap(x.youtube)}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${echap(x.youtube)}/mqdefault.jpg" alt="Voir la vidéo sur YouTube" loading="lazy"></a>
        <div class="pile"><div><h3>${echap(x.titre)}</h3><small><a href="${profil(x.auteur_id)}" target="_blank" rel="noopener">${echap(nom(x))}</a> · ${echap(x.niveau)}${x.duree ? ' · ' + echap(x.duree) : ''} · ${date(x.envoyee_le)}</small></div>
          <p class="texte-libre">${echap(x.description)}</p>
          ${x.remarque ? `<p class="texte-libre"><b>Votre dernière remarque :</b> ${echap(x.remarque)}</p>` : ''}
          ${x.quiz.length ? `<details><summary>Quiz : ${x.quiz.length} question${x.quiz.length > 1 ? 's' : ''}</summary><ol>${x.quiz.map(q => `<li><b>${echap(q.q)}</b><ul>${q.choix.map((r, i) => `<li>${i === +q.bonne ? '✓ <b>' + echap(r) + '</b>' : echap(r)}</li>`).join('')}</ul>${q.explication ? `<small>${echap(q.explication)}</small>` : ''}</li>`).join('')}</ol></details>` : '<small>Sans quiz</small>'}
          ${x.fichier ? `<div><button type="button" class="btn btn-petit" data-ens-pdf>Ouvrir la fiche PDF : ${echap(x.fichier_titre)}</button></div>` : ''}
          <label>Mettre dans <select data-ens-formation><option value="">Vidéo indépendante</option>${optPlaylists().filter(([v]) => v).map(([v, t]) => `<option value="${echap(v)}"${v === x.playlist_id ? ' selected' : ''}>${echap(t)}</option>`).join('')}</select></label>
          <label>Remarque pour l’enseignant <textarea rows="2" maxlength="1000" data-ens-remarque></textarea></label>
          <p class="erreur" role="alert" hidden></p>
          <div class="actions-ens"><button type="button" class="btn btn-principal" data-ens-publier>Valider et mettre en ligne</button><button type="button" class="btn" data-ens-renvoi="a_corriger">Demander une correction</button><button type="button" class="btn btn-danger" data-ens-renvoi="refusee">Refuser</button></div></div></article>`;
    const volets = {}; volets.candidatures = `<div class="carte"><h2>Nouveaux professeurs ${candidats.length ? `<span class="pastille">${candidats.length}</span>` : ''}</h2>${candidats.length ? `<ul class="historique">${candidats.map(x => `<li data-candidat="${echap(x.id)}"><b>${echap(x.nom)}</b> · ${echap(x.specialite)}<br><small>${lienMail(x)} · ${date(x.demandee_le)}</small><p class="texte-libre">${echap(x.motivation)}</p><p class="erreur" role="alert" hidden></p>
          <div class="actions-ens"><button type="button" class="btn btn-principal" data-prof="accepter">Accepter et envoyer l’e-mail</button><button type="button" class="btn btn-danger" data-prof="refuser">Refuser</button></div></li>`).join('')}</ul>` : vide('createur', 'Aucune demande.')}
        ${invites.length ? `<h3>Demandes traitées</h3><ul class="historique">${invites.map(x => `<li data-candidat="${echap(x.id)}"><b>${echap(x.nom)}</b> · ${echap(x.specialite)}<br><small>${lienMail(x)} · ${STATUTS_PROF[x.statut]}${x.statut === 'acceptee' ? (x.mail_le ? ' · e-mail envoyé le ' + date(x.mail_le) : ' · e-mail non envoyé') : ''}</small><p class="erreur" role="alert" hidden></p>
          <div class="actions-ens">${x.statut === 'acceptee' ? '<button type="button" class="btn btn-petit btn-principal" data-prof="envoyer">Renvoyer l’e-mail</button><button type="button" class="btn btn-petit btn-danger" data-prof="refuser">Annuler l’accord</button>' : '<button type="button" class="btn btn-petit" data-prof="accepter">Accepter finalement</button>'}</div></li>`).join('')}</ul>` : ''}<div class="captcha" id="captchaProf"></div></div>
      <div class="carte"><h2>Demandes des membres ${demandes.length ? `<span class="pastille">${demandes.length}</span>` : ''}</h2>${demandes.length ? `<ul class="historique">${demandes.map(x => `<li data-membre="${echap(x.user_id)}"><b><a href="${profil(x.user_id)}" target="_blank" rel="noopener">${echap(nom(x))}</a></b> · ${echap(x.specialite)}<br><small>${date(x.demande_le)}</small><p class="texte-libre">${echap(x.motivation)}</p>
          <label>Remarque (facultatif) <input maxlength="500" data-ens-remarque></label><p class="erreur" role="alert" hidden></p>
          <div class="actions-ens"><button type="button" class="btn btn-principal" data-ens-decider="actif">Accepter</button><button type="button" class="btn btn-danger" data-ens-decider="refuse">Refuser</button></div></li>`).join('')}</ul>` : vide('createur', 'Aucune demande.')}</div>`;
    volets.lecons = file.length ? `<div class="cartes-liste">${file.map(lecon).join('')}</div>` : `<div class="carte">${vide('valide', 'Aucune leçon à valider.')}</div>`;
    c.innerHTML = volets[volet] || '';
    if (volet === 'comptes') tableau(c, { id: 'createurs', lignes: autres, icone: 'createur', nom: 'compte', noms: 'comptes', vide: 'Aucun compte créateur pour le moment.', texte: x => nom(x) + ' ' + x.specialite,
      filtres: [{ cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts'], ['actif', 'Actifs'], ['refuse', 'Refusés'], ['retire', 'Accès retirés']], test: (x, v) => x.statut === v }],
      colonnes: [{ titre: 'Nom', cellule: x => `<div class="cellule-titre">${avatar(nom(x))}<a href="${profil(x.user_id)}" target="_blank" rel="noopener"><b>${echap(nom(x))}</b></a></div>`, tri: nom, classe: 'col-titre' }, { titre: 'Spécialité', cellule: x => echap(x.specialite), tri: x => x.specialite }, { titre: 'Leçons en ligne', cellule: x => p.data.filter(y => y.auteur_id === x.user_id && y.statut === 'publiee').length, tri: x => p.data.filter(y => y.auteur_id === x.user_id && y.statut === 'publiee').length, classe: 'num' }, { titre: 'Décision', cellule: x => x.decide_le ? date(x.decide_le) : '—', tri: x => x.decide_le || '' }, { titre: 'Statut', cellule: x => badge(STATUTS_ENS[x.statut], x.statut === 'actif' ? 'ok' : 'ko'), tri: x => x.statut }],
      actions: x => lienIco('message', 'Envoyer un message', SITE + 'academy.html#messages-u-' + encodeURIComponent(x.user_id)) + (x.statut === 'actif' ? `<button type="button" class="btn btn-petit btn-danger" data-compte-ens="${echap(x.user_id)}" data-vers="retire">Retirer l’accès</button>` : `<button type="button" class="btn btn-petit" data-compte-ens="${echap(x.user_id)}" data-vers="actif">Donner l’accès</button>`),
      apres: z => z.querySelectorAll('[data-compte-ens]').forEach(b => { b.onclick = async () => {
        if (b.dataset.vers === 'retire' && !confirm('Retirer l’accès enseignant ? Ses leçons en ligne restent.')) return;
        b.disabled = true; const r = await sb.rpc('admin_enseignant_decider', { p_user: b.dataset.compteEns, p_statut: b.dataset.vers, p_remarque: null }); b.disabled = false;
        if (r.error) { alert(erreurEns(r.error)); return; } if (c.isConnected) afficherEnseignants(c, volet);
      }; }) });
    if (volet === 'traitees') tableau(c, { id: 'lecons-traitees', lignes: suivi, icone: 'video', nom: 'leçon', noms: 'leçons', vide: 'Aucune leçon traitée.', texte: x => x.titre + ' ' + nom(x),
      filtres: [{ cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts'], ['publiee', 'En ligne'], ['a_corriger', 'À corriger'], ['refusee', 'Refusées']], test: (x, v) => x.statut === v }],
      colonnes: [{ titre: 'Leçon', cellule: x => `<b>${echap(x.titre)}</b>`, tri: x => x.titre, classe: 'col-titre' }, { titre: 'Créateur', cellule: x => echap(nom(x)), tri: nom }, { titre: 'Date', cellule: x => date(x.decidee_le || x.envoyee_le), tri: x => x.decidee_le || x.envoyee_le }, { titre: 'Statut', cellule: x => badge(STATUTS_LECON[x.statut], { publiee: 'ok', a_corriger: 'attente', refusee: 'ko' }[x.statut]), tri: x => x.statut }],
      actions: x => x.video_id ? lienIco('lien', 'Voir la leçon', urlVideo(x.video_id)) : '' });
    const agir = async (zone, f) => {
      const err = zone.querySelector('.erreur'), bs = [...zone.querySelectorAll('button')]; err.hidden = true; bs.forEach(b => { b.disabled = true; });
      try { await f(); if (c.isConnected) await afficherEnseignants(c, volet); else actualiserCompteurs(); }
      catch (x) { bs.forEach(b => { b.disabled = false; }); err.textContent = erreurEns(x); err.hidden = false; }
    };
    const rpc = async (n, a) => { const r = await sb.rpc(n, a); if (r.error) throw r.error; return r.data; };
    const verif = $('captchaProf') && i.data.some(x => x.statut !== 'inscrite') ? YASupa.captcha($('captchaProf')) : null;
    const envoyerMail = async x => {
      const captchaToken = await verif.jeton();
      if (YASupa.CFG.turnstile && !captchaToken) throw { captcha: true };
      const r = await sb.auth.signInWithOtp({ email: x.email, options: { shouldCreateUser: true, data: { nom: x.nom, professeur: true }, emailRedirectTo: SITE + 'academy.html', captchaToken } });
      verif.reinit();
      if (r.error) throw r.error;
      await rpc('admin_professeur_mail', { p_id: x.id });
    };
    c.querySelectorAll('[data-candidat]').forEach(li => li.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => {
      const x = i.data.find(y => y.id === li.dataset.candidat), a = b.dataset.prof;
      if (a === 'refuser' && !confirm(x.statut === 'acceptee' ? 'Annuler l’accord donné à ' + x.nom + ' ?' : 'Refuser la demande de ' + x.nom + ' ?')) return;
      agir(li, async () => {
        if (a !== 'envoyer') await rpc('admin_professeur_decider', { p_id: x.id, p_accepter: a === 'accepter' });
        if (a === 'refuser') return;
        try { await envoyerMail(x); }
        catch (e) { if (a === 'envoyer') throw e; alert('Demande acceptée, mais l’e-mail n’est pas parti : ' + erreurEns(e) + ' Utilisez « Renvoyer l’e-mail ».'); }
      });
    }));
    c.querySelectorAll('[data-membre]').forEach(li => li.querySelectorAll('[data-ens-decider]').forEach(b => b.onclick = () => {
      const s = b.dataset.ensDecider, r = li.querySelector('[data-ens-remarque]');
      if (s === 'retire' && !confirm('Retirer l’accès enseignant ? Ses leçons en ligne restent.')) return;
      agir(li, () => rpc('admin_enseignant_decider', { p_user: li.dataset.membre, p_statut: s, p_remarque: r ? r.value : null }));
    }));
    c.querySelectorAll('[data-lecon]').forEach(z => {
      const x = p.data.find(y => y.id === z.dataset.lecon), pdf = z.querySelector('[data-ens-pdf]');
      if (pdf) pdf.onclick = async () => {
        const f = window.open('', '_blank'), r = await sb.storage.from('propositions').createSignedUrl(x.fichier, 600);
        if (r.error) { if (f) f.close(); const err = z.querySelector('.erreur'); err.textContent = ERREURS_ENS.YA105; err.hidden = false; return; }
        if (f) { f.opener = null; f.location = r.data.signedUrl; } else location.href = r.data.signedUrl;
      };
      z.querySelectorAll('[data-ens-renvoi]').forEach(b => b.onclick = () => {
        const s = b.dataset.ensRenvoi, r = z.querySelector('[data-ens-remarque]').value.trim();
        if (s === 'refusee' && r && !confirm('Refuser définitivement cette leçon ?')) return;
        agir(z, async () => { await rpc('admin_proposition_renvoyer', { p_id: x.id, p_statut: s, p_remarque: r }); if (s === 'refusee' && x.fichier) sb.storage.from('propositions').remove([x.fichier]).catch(() => {}); });
      });
      z.querySelector('[data-ens-publier]').onclick = () => {
        if (!confirm('Mettre cette leçon en ligne pour tous les étudiants ?')) return;
        agir(z, async () => {
          let nomFiche = null;
          if (x.fichier) {
            const d = await sb.storage.from('propositions').download(x.fichier); if (d.error) throw { code: 'YA105' };
            nomFiche = 'enseignant-' + x.id + '-' + Date.now().toString(36) + '.pdf';
            const u = await sb.storage.from('fiches').upload(nomFiche, d.data, { contentType: 'application/pdf', upsert: false }); if (u.error) throw u.error;
          }
          try { await rpc('admin_proposition_publier', { p_id: x.id, p_playlist: z.querySelector('[data-ens-formation]').value || null, p_fichier: nomFiche ? 'supabase://fiches/' + nomFiche : null }); }
          catch (e2) { if (nomFiche) sb.storage.from('fiches').remove([nomFiche]).catch(() => {}); throw e2; }
          if (x.fichier) sb.storage.from('propositions').remove([x.fichier]).catch(() => {});
          toast('Leçon en ligne.');
          if (!nbModifs()) await recharger();
        });
      };
    });
  }

  async function afficherAccueil(c) {
    const A = etat.A, sb = etat.sb, questions = A.videos.concat(A.notes).reduce((n, x) => n + (x.quiz || []).length, 0);
    const kpi = (lien, i, n, t, cle) => `<a class="kpi" href="#${lien}"><span class="kpi-ic">${ico(i)}</span><span><b${cle ? ` data-kpi="${cle}"` : ''}>${n}</b><span>${t}</span></span></a>`;
    const modifs = nbModifs();
    c.innerHTML = `<div class="kpis">${kpi('utilisateurs', 'membres', '…', 'Utilisateurs', 'utilisateurs')}${kpi('cours', 'cours', A.playlists.filter(publie).length, 'Cours publiés')}${kpi('videos', 'video', A.videos.filter(publie).length, 'Vidéos')}${kpi('documents', 'pdf', A.documents.filter(publie).length, 'Documents PDF')}
        ${kpi('createurs/comptes', 'createur', '…', 'Créateurs', 'createurs')}${kpi('certifications', 'certif', '…', 'Certificats', 'certificats')}${kpi('reels', 'reel', (A.reels || []).filter(publie).length, 'Shorts / Reels')}${kpi('quiz', 'quiz', questions, 'Questions de quiz')}</div>
      <div class="grille-accueil">
        <section class="carte"><h2>${ico('cloche')}À traiter</h2><div id="aTraiter">${attente()}</div></section>
        <section class="carte"><h2>${ico('stats')}Activité récente</h2><div id="activite">${attente()}</div></section>
        <section class="carte"><div id="grapheActifs">${attente()}</div></section>
        <section class="carte"><div id="grapheInscrits">${attente()}</div></section>
        <section class="carte large"><div class="carte-tete"><h2>${ico('video')}Derniers contenus ajoutés</h2><a class="btn btn-petit" href="#videos">Toutes les vidéos</a></div><div id="derniers">${attente()}</div></section>
      </div>`;
    const poser = (k, n) => { const z = c.querySelector(`[data-kpi="${k}"]`); if (z) z.textContent = n == null ? '—' : n.toLocaleString('fr-FR'); };
    const mettre = (id, html) => { const z = c.querySelector('#' + id); if (z) z.innerHTML = html; };
    compter('profils').then(n => poser('utilisateurs', n));
    compter('enseignants', q => q.eq('statut', 'actif')).then(n => poser('createurs', n));
    compter('certificats', q => q.eq('revoque', false)).then(n => poser('certificats', n));
    actualiserCompteurs().then(async () => {
      let facteurs = null; try { const r = await sb.auth.mfa.listFactors(); facteurs = ((r.data && r.data.all) || []).some(f => f.factor_type === 'totp' && f.status === 'verified'); } catch (e) {}
      const pl = (n, un, des) => n + ' ' + (n > 1 ? des : un), aProteger = A.documents.filter(d => /^documents\//.test(d.fichier || '')).length;
      const l = [[nb('candidatures'), 'createurs/candidatures', 'createur', n => pl(n, 'candidature de créateur', 'candidatures de créateurs')], [nb('lecons'), 'createurs/lecons', 'video', n => pl(n, 'leçon à valider', 'leçons à valider')], [nb('questions'), 'messages/questions', 'message', n => pl(n, 'question sans réponse', 'questions sans réponse')],
        [nb('avis'), 'cours/avis', 'etoile', n => pl(n, 'avis à valider', 'avis à valider')], [nb('signalements'), 'messages/signalees', 'alerte', n => pl(n, 'question signalée', 'questions signalées')], [nb('messagerie'), 'messages/messagerie', 'alerte', n => pl(n, 'message signalé', 'messages signalés')],
        [nb('erreurs'), 'parametres/erreurs', 'alerte', n => pl(n, 'erreur technique', 'erreurs techniques')], [aProteger, 'documents', 'pdf', n => pl(n, 'fiche PDF à protéger', 'fiches PDF à protéger')], [facteurs === false ? 1 : 0, 'profil/securite', 'reglages', () => 'Vérification en deux étapes désactivée']].filter(x => x[0]);
      const incomplet = Object.values(etat.nb).some(x => x == null);
      mettre('aTraiter', (modifs ? `<p class="avis-modifs">${ico('envoyer')}${pl(modifs, 'modification attend', 'modifications attendent')} d’être publiée${modifs > 1 ? 's' : ''}.</p>` : '') + (l.length ? `<ul class="taches">${l.map(([n, r, i, t]) => `<li><a href="#${r}">${ico(i)}<span>${t(n)}</span><span aria-hidden="true">›</span></a></li>`).join('')}</ul>` : incomplet ? vide('alerte', 'Certaines informations n’ont pas pu être chargées.') : vide('valide', 'Tout est à jour.')));
    });
    chargerStats().then(S => { mettre('grapheActifs', graphe('Étudiants actifs, 30 derniers jours', S.actifs_jour, 'actif(s)')); mettre('grapheInscrits', graphe('Inscriptions, 30 derniers jours', S.inscriptions_jour, 'inscription(s)', 'or')); })
      .catch(e => { const m = `<p class="erreur">${echap(messageErreur(e))}</p>`; mettre('grapheActifs', m); mettre('grapheInscrits', m); });
    const recents = (t, cols, d, n) => sb.from(t).select(cols).order(d, { ascending: false }).limit(n || 8).then(r => r.data || [], () => []);
    Promise.all([recents('profils', 'id,nom,cree_le', 'cree_le'), recents('questions', 'auteur,texte,cree_le', 'cree_le'), recents('avis_formations', 'note,playlist_id,envoye_le,profils(nom)', 'envoye_le'), recents('certificats', 'nom,formation,delivre_le', 'delivre_le'), recents('propositions_lecons', 'titre,envoyee_le,profils(nom)', 'envoyee_le')]).then(([p, q, a, k, l]) => {
      const nom = x => (x.profils && x.profils.nom) || 'Un membre';
      const f = [].concat(p.map(x => [x.cree_le, 'membres', `<b>${echap(x.nom || 'Un membre')}</b> s’est inscrit`, 'utilisateurs']), q.map(x => [x.cree_le, 'message', `<b>${echap(x.auteur || 'Étudiant')}</b> a posé une question`, 'messages/questions']), a.map(x => [x.envoye_le, 'etoile', `<b>${echap(nom(x))}</b> a noté ${echap(nomFormation(x.playlist_id))} : ${x.note}/5`, 'cours/avis']),
        k.map(x => [x.delivre_le, 'certif', `<b>${echap(x.nom)}</b> a obtenu le certificat ${echap(x.formation)}`, 'certifications']), l.map(x => [x.envoyee_le, 'createur', `<b>${echap(nom(x))}</b> a proposé « ${echap(x.titre)} »`, 'createurs/lecons'])).sort((x, y) => Date.parse(y[0]) - Date.parse(x[0])).slice(0, 8);
      mettre('activite', f.length ? `<ul class="fil">${f.map(([d, i, t, r]) => `<li><span class="fil-ic">${ico(i)}</span><a href="#${r}">${t}</a><small>${dateHeure(d)}</small></li>`).join('')}</ul>` : vide('stats', 'Aucune activité pour le moment.'));
    });
    Promise.all([recents('videos', 'id,cree_le', 'cree_le', 8), recents('playlists', 'id,cree_le', 'cree_le', 8)]).then(([v, p]) => {
      const l = v.map(x => ({ d: x.cree_le, t: 'Vidéo', x: A.videos.find(y => y.id === x.id), s: 'videos' })).concat(p.map(x => ({ d: x.cree_le, t: 'Formation', x: A.playlists.find(y => y.id === x.id), s: 'playlists' })), (A.reels || []).filter(r => r.date).map(r => ({ d: r.date + 'T12:00', t: 'Reel', x: r, s: 'reels' }))).filter(y => y.x).sort((a, b) => Date.parse(b.d) - Date.parse(a.d)).slice(0, 8);
      mettre('derniers', l.length ? `<table class="tableau"><thead><tr><th scope="col">Titre</th><th scope="col">Type</th><th scope="col">Date</th><th scope="col">Statut</th><th scope="col" class="col-actions">Actions</th></tr></thead><tbody>${l.map(y => `<tr><td data-label="Titre" class="col-titre"><div class="cellule-titre">${SECTIONS[y.s].vignette(y.x)}<b>${echap(y.x.titre)}</b></div></td><td data-label="Type">${y.t}</td><td data-label="Date">${dateCourte(y.d)}</td><td data-label="Statut">${etatLigne(y.s, y.x)}</td><td class="col-actions"><div class="actions">${btnIco('crayon', 'Modifier', `data-agir="editer" data-sec="${y.s}" data-i="${A[SECTIONS[y.s].cle].indexOf(y.x)}"`)}</div></td></tr>`).join('')}</tbody></table>` : vide('video', 'Aucun contenu pour le moment.'));
    });
  }

  async function pageYoutube(c) {
    const sb = etat.sb, A = etat.A, pls = A.playlists.filter(p => p.youtube_liste);
    actionPage(`<button type="button" class="btn btn-principal" id="synchroYoutube">${ico('synchro')}Synchroniser maintenant</button>`);
    $('synchroYoutube').onclick = async () => {
      if (nbModifs() && !confirm('Des modifications ne sont pas publiées : elles seront perdues. Continuer ?')) return;
      const b = $('synchroYoutube'); b.disabled = true; b.textContent = 'Synchronisation…';
      const { data: n, error } = await sb.rpc('synchroniser_youtube_maintenant');
      if (b.isConnected) { b.disabled = false; b.textContent = 'Synchroniser maintenant'; }
      if (error) { alert('Synchronisation impossible : ' + messageErreur(error)); return; }
      alert(n ? n + ' vidéo(s) ajoutée(s) à l’Académie.' : 'Aucune nouvelle vidéo.');
      await recharger(); if (c.isConnected) afficher();
    };
    const [{ data, error }, { data: ch }] = await Promise.all([sb.from('youtube_synchro').select('*'), sb.from('youtube_chaine').select('*')]);
    if (error) throw error;
    const l = [['shorts', 'Shorts → Reels', (A.reels || []).filter(r => r.youtube).length], ['videos', 'Vidéos sans formation', A.videos.filter(v => !v.playlist && v.youtube).length]].map(([g, titre, n]) => ({ titre, n, type: 'Chaîne', s: (ch || []).find(x => x.genre === g) })).filter(x => x.s)
      .concat(pls.map(p => ({ titre: p.titre, n: A.videos.filter(v => v.playlist === p.id && v.youtube).length, type: 'Playlist', url: p.youtube_liste, s: (data || []).find(x => x.playlist_id === p.id) })));
    if (!c.isConnected) return;
    tableau(c, { id: 'youtube', lignes: l, icone: 'synchro', nom: 'source', noms: 'sources', vide: 'Aucune formation reliée à une playlist YouTube.', texte: x => x.titre,
      colonnes: [{ titre: 'Source', cellule: x => `<b>${echap(x.titre)}</b>`, tri: x => x.titre, classe: 'col-titre' }, { titre: 'Type', cellule: x => x.type, tri: x => x.type }, { titre: 'Vidéos', cellule: x => x.n, tri: x => x.n, classe: 'num' }, { titre: 'Dernière synchronisation', cellule: x => x.s ? dateHeure(x.s.derniere) : '—', tri: x => x.s ? x.s.derniere : '' }, { titre: 'Statut', cellule: x => !x.s ? badge('En attente', 'attente') : x.s.statut === 'ok' ? badge('À jour', 'ok') : badge(x.s.statut, 'ko') }],
      actions: x => x.url ? lienIco('lien', 'Ouvrir la playlist YouTube', /^https?:/.test(x.url) ? x.url : 'https://www.youtube.com/playlist?list=' + encodeURIComponent(x.url)) : '' });
  }

  async function lierCao() {
    const sb = etat.sb, f = $('formCao'); if (!f) return;
    const MEDIAS = YASupa.CFG.url + '/storage/v1/object/public/medias/';
    let cao = null, vue = null, pret = null;
    const charger = () => cao || (cao = import(new URL('../cad/cao.js', document.querySelector('script[src*="admin.js"]').src).href));
    const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'modele';
    const lister = async () => {
      const { data } = await sb.from('modeles_cad').select('*').order('ordre').order('cree_le', { ascending: false });
      if (!$('listeCao')) return;
      tableau($('listeCao'), { id: 'modeles', lignes: data || [], icone: 'cube', nom: 'modèle', noms: 'modèles', vide: 'Aucun modèle pour le moment.', texte: m => [m.titre, m.logiciel, m.description].join(' '),
        colonnes: [{ titre: 'Modèle', cellule: m => `<div class="cellule-titre">${m.miniature ? `<img class="vignette" src="${echap(MEDIAS + m.miniature)}" alt="" loading="lazy">` : `<span class="vignette">${ico('cube')}</span>`}<b>${echap(m.titre)}</b></div>`, tri: m => m.titre, classe: 'col-titre' }, { titre: 'Logiciel', cellule: m => echap(m.logiciel || '—'), tri: m => m.logiciel }, { titre: 'Dimensions', cellule: m => echap(m.dimensions || '—') }, { titre: 'Pièces', cellule: m => m.nb_pieces || 1, tri: m => m.nb_pieces || 1, classe: 'num' }, { titre: 'Statut', cellule: m => m.publie ? badge('Publié', 'ok') : badge('Masqué', 'attente'), tri: m => m.publie ? 1 : 0 }],
        actions: m => lienIco('lien', 'Voir sur le portfolio', SITE + 'index.html#modeles-3d') + `<button type="button" class="btn btn-petit" data-cao-publie="${echap(m.id)}" data-v="${m.publie ? '' : '1'}">${m.publie ? 'Masquer' : 'Publier'}</button>` + btnIco('poubelle', 'Supprimer', `data-cao-suppr="${echap(m.id)}"`, 'danger'),
        apres: z => {
          z.querySelectorAll('[data-cao-publie]').forEach(b => b.onclick = async () => {
            const r = await sb.from('modeles_cad').update({ publie: !!b.dataset.v }).eq('id', b.dataset.caoPublie); if (r.error) alert(messageErreur(r.error)); lister();
          });
          z.querySelectorAll('[data-cao-suppr]').forEach(b => b.onclick = async () => {
            const m = (data || []).find(x => x.id === b.dataset.caoSuppr);
            if (!m || !confirm('Supprimer définitivement « ' + m.titre + ' » du portfolio ?')) return;
            const r = await sb.from('modeles_cad').delete().eq('id', m.id); if (r.error) { alert(messageErreur(r.error)); return; }
            await sb.storage.from('medias').remove([m.fichier, m.miniature].filter(Boolean));
            lister();
          });
        } });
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

  async function afficherErreurs(c) {
    const sb = etat.sb, { data, error } = await sb.from('erreurs_client').select('*').order('cree_le', { ascending: false }).limit(500);
    if (error) throw error; if (!c.isConnected) return;
    const groupes = {};
    (data || []).forEach(e => { const g = groupes[e.message] = groupes[e.message] || { message: e.message, n: 0, comptes: new Set(), dernier: e }; g.n++; if (e.user_id) g.comptes.add(e.user_id); });
    const app = ua => /YousfiAcademyApp/.test(ua) ? 'Application Android' : /Android/.test(ua) ? 'Android (navigateur)' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Autre';
    actionPage((data || []).length ? '<button type="button" class="btn" id="viderErreurs">Tout effacer (corrigé)</button>' : '');
    tableau(c, { id: 'erreurs', lignes: Object.values(groupes).sort((a, b) => b.n - a.n), icone: 'valide', nom: 'erreur', noms: 'erreurs', vide: 'Aucune erreur signalée.', texte: g => [g.message, g.dernier.source, g.dernier.page, app(g.dernier.appareil || ''), g.dernier.version].join(' '),
      colonnes: [{ titre: 'Message', cellule: g => `<b class="texte-erreur">${echap(g.message)}</b><small>${echap(g.dernier.source || '')}</small>`, classe: 'col-large' }, { titre: 'Fois', cellule: g => g.n, tri: g => g.n, classe: 'num' }, { titre: 'Comptes', cellule: g => g.comptes.size || '—', tri: g => g.comptes.size, classe: 'num' }, { titre: 'Page', cellule: g => echap(g.dernier.page || '—'), tri: g => g.dernier.page }, { titre: 'Appareil', cellule: g => app(g.dernier.appareil || ''), tri: g => app(g.dernier.appareil || '') }, { titre: 'Version', cellule: g => echap(g.dernier.version || '?'), tri: g => g.dernier.version }, { titre: 'Dernière fois', cellule: g => dateHeure(g.dernier.cree_le), tri: g => g.dernier.cree_le }] });
    if ($('viderErreurs')) $('viderErreurs').onclick = async () => {
      if (!confirm('Effacer toutes les erreurs enregistrées ? (à faire une fois le problème corrigé)')) return;
      const r = await sb.from('erreurs_client').delete().gte('id', 0); if (r.error) alert(messageErreur(r.error)); if (c.isConnected) afficherErreurs(c); actualiserCompteurs();
    };
  }
  async function afficherCertificats(c) {
    const sb = etat.sb, data = await toutes('certificats', '*', 'delivre_le');
    if (!c.isConnected) return;
    const NIV = { associate: 'Associate', professional: 'Professional', expert: 'Expert' };
    tableau(c, { id: 'certificats', lignes: data, icone: 'certif', nom: 'certificat', noms: 'certificats', vide: 'Aucun certificat délivré pour le moment.', texte: k => [k.nom, k.formation, k.id, k.niveau].join(' '),
      filtres: [{ cle: 'statut', label: 'Statut', options: [['', 'Tous les statuts'], ['valide', 'Valides'], ['revoque', 'Révoqués']], test: (k, v) => !!k.revoque === (v === 'revoque') }, { cle: 'niveau', label: 'Niveau', options: [['', 'Tous les niveaux']].concat(Object.entries(NIV)), test: (k, v) => k.niveau === v }],
      colonnes: [{ titre: 'Titulaire', cellule: k => `<div class="cellule-titre">${avatar(k.nom)}<b>${echap(k.nom)}</b></div>`, tri: k => k.nom, classe: 'col-titre' }, { titre: 'Formation', cellule: k => echap(k.formation), tri: k => k.formation }, { titre: 'Niveau', cellule: k => echap(NIV[k.niveau] || k.niveau), tri: k => k.niveau }, { titre: 'Score', cellule: k => k.score != null ? k.score + ' %' : '—', tri: k => k.score == null ? -1 : k.score, classe: 'num' }, { titre: 'Numéro', cellule: k => `<code>${echap(k.id)}</code>` }, { titre: 'Date', cellule: k => dateCourte(k.delivre_le), tri: k => k.delivre_le },
        { titre: 'Statut', cellule: k => k.revoque ? badge('Révoqué', 'ko') + (k.motif ? `<small>${echap(k.motif)}</small>` : '') : badge('Valide', 'ok'), tri: k => k.revoque ? 1 : 0 }],
      actions: k => lienIco('lien', 'Vérifier le certificat', SITE + 'verifier.html?id=' + encodeURIComponent(k.id)) + `<button type="button" class="btn btn-petit${k.revoque ? '' : ' btn-danger'}" data-cert="${echap(k.id)}">${k.revoque ? 'Rétablir' : 'Révoquer'}</button>`,
      apres: z => z.querySelectorAll('[data-cert]').forEach(b => { b.onclick = async () => {
        const k = data.find(x => x.id === b.dataset.cert), retablir = !!k.revoque;
        const motif = retablir ? null : prompt('Motif de la révocation (visible sur la page de vérification) :', 'Certificat annulé');
        if (!retablir && motif == null) return;
        if (!confirm(retablir ? 'Rétablir ce certificat ?' : 'Révoquer ce certificat ? La page de vérification indiquera qu’il est annulé.')) return;
        const r = await sb.from('certificats').update({ revoque: !retablir, motif: retablir ? null : String(motif).slice(0, 300) }).eq('id', k.id);
        if (r.error) alert(messageErreur(r.error)); if (c.isConnected) afficherCertificats(c);
      }; }) });
  }

  async function lierAnnonces() {
    const sb = etat.sb, f = $('formAnnonce'); if (!f) return;
    f.elements.lien.onchange = () => { f.elements.autre.hidden = f.elements.lien.value !== 'autre'; };
    const epingle = a => !!a.epinglee_jusqua && Date.parse(a.epinglee_jusqua) > Date.now();
    const lister = async () => {
      const { data } = await sb.from('annonces').select('*').order('id', { ascending: false }).limit(200);
      if (!$('listeAnnonces')) return;
      const LIENS = { '#accueil': 'Accueil', '#playlists': 'Formations', '#reels': 'Reels', '#classement': 'Classement' };
      tableau($('listeAnnonces'), { id: 'annonces', lignes: data || [], parPage: 10, icone: 'cloche', nom: 'notification', noms: 'notifications', vide: 'Aucune notification envoyée.', texte: a => a.titre + ' ' + (a.texte || ''),
        colonnes: [{ titre: 'Notification', cellule: a => `<b>${echap(a.titre)}</b>${a.texte ? `<div class="texte-coupe">${echap(a.texte)}</div>` : ''}`, classe: 'col-large' }, { titre: 'Ouvre', cellule: a => echap(LIENS[a.lien] || a.lien || '—') }, { titre: 'Date', cellule: a => dateHeure(a.cree_le), tri: a => a.cree_le }, { titre: 'Accueil', cellule: a => epingle(a) ? badge('Jusqu’au ' + new Date(a.epinglee_jusqua).toLocaleDateString('fr-FR'), 'info') : '—' }],
        actions: a => `<button type="button" class="btn btn-petit" data-annonce-epingle="${a.id}">${epingle(a) ? 'Retirer de l’accueil' : 'Épingler 7 jours'}</button>` + btnIco('poubelle', 'Supprimer', `data-annonce-suppr="${a.id}"`, 'danger'),
        apres: z => {
          z.querySelectorAll('[data-annonce-epingle]').forEach(b => b.onclick = async () => {
            const a = data.find(x => String(x.id) === b.dataset.annonceEpingle), r = await sb.from('annonces').update({ epinglee_jusqua: epingle(a) ? null : new Date(Date.now() + 7 * 864e5).toISOString() }).eq('id', a.id); if (r.error) alert(messageErreur(r.error)); lister();
          });
          z.querySelectorAll('[data-annonce-suppr]').forEach(b => b.onclick = async () => {
            if (!confirm('Supprimer cette notification ? Elle disparaîtra de la cloche des étudiants.')) return;
            const r = await sb.from('annonces').delete().eq('id', b.dataset.annonceSuppr); if (r.error) alert(messageErreur(r.error)); lister();
          });
        } });
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const err = $('erreurAnnonce'); err.hidden = true;
      const lien = f.elements.lien.value === 'autre' ? f.elements.autre.value.trim() : f.elements.lien.value;
      if (f.elements.lien.value === 'autre' && !/^https:\/\/\S+$/.test(lien)) { err.textContent = 'L’adresse doit commencer par https://'; err.hidden = false; return; }
      if (!confirm('Envoyer cette notification à tous les étudiants ?')) return;
      const r = await sb.from('annonces').insert({ titre: f.elements.titre.value.trim(), texte: f.elements.texte.value.trim() || null, lien: lien || null, epinglee_jusqua: Number(f.elements.epingle.value) ? new Date(Date.now() + Number(f.elements.epingle.value) * 864e5).toISOString() : null });
      if (r.error) { err.textContent = messageErreur(r.error); err.hidden = false; return; }
      f.reset(); f.elements.autre.hidden = true; toast('Notification envoyée.'); lister();
    };
    lister();
  }

  const NFC_ACTIONS = { academy: 'Ouvrir l’Academy', application: 'Télécharger l’application', instagram: 'Instagram', tiktok: 'TikTok', email: 'E-mail', appel: 'Appeler', contact: 'Enregistrer le contact', portfolio: 'Portfolio', engrenages: 'Engrenages tournés' };
  const NFC_SOURCES = { puce: 'Puce NFC', qr: 'QR code', carte: 'Carte', affiche: 'Affiche', lien: 'Lien direct' };
  const tuiles = l => `<div class="kpis kpis--3">${l.map(([i, n, t]) => `<div class="kpi"><span class="kpi-ic">${ico(i)}</span><span><b>${Number(n || 0).toLocaleString('fr-FR')}</b><span>${t}</span></span></div>`).join('')}</div>`;
  async function afficherNfc(c) {
    const r = await etat.sb.rpc('nfc_stats'); if (r.error) throw r.error;
    const S = r.data; if (!S) throw new Error('Compteur indisponible.'); if (!c.isConnected) return;
    const table = (titre, col, noms, v) => { v = v || {}; const l = Object.keys(noms).filter(k => v[k]).sort((a, b) => v[b] - v[a]), max = Math.max(1, ...l.map(k => +v[k])); return `<section class="carte"><h2>${titre}</h2>${l.length ? `<table class="tableau tableau--simple"><thead><tr><th scope="col">${col}</th><th scope="col">Nombre</th></tr></thead><tbody>${l.map(k => `<tr><td>${noms[k]}<span class="jauge"><i style="width:${v[k] / max * 100}%"></i></span></td><td class="num">${Number(v[k])}</td></tr>`).join('')}</tbody></table>` : vide('stats', 'Pas encore de visite.')}</section>`; };
    c.innerHTML = `${tuiles([['stats', S.aujourdhui, 'Ouvertures aujourd’hui'], ['stats', S.semaine, 'Sur 7 jours'], ['stats', S.total, 'Au total']])}<div class="grille-accueil"><section class="carte large">${graphe('Ouvertures par jour, 30 derniers jours', S.jours, 'ouverture(s)', 'or')}</section>${table('D’où viennent les visites', 'Origine', NFC_SOURCES, S.sources)}${table('Boutons touchés', 'Bouton', NFC_ACTIONS, S.actions)}</div>`;
  }
  function chargerStats() {
    if (etat.stats && Date.now() - etat.statsLe < 60000) return etat.stats;
    etat.statsLe = Date.now();
    etat.stats = etat.sb.rpc('stats_admin').then(r => { if (r.error) throw r.error; if (!r.data) throw new Error('Statistiques indisponibles.'); return r.data; });
    etat.stats.catch(() => { etat.stats = null; });
    return etat.stats;
  }
  async function statsEtudiants(c) {
    const S = await chargerStats(); if (!c.isConnected) return;
    c.innerHTML = `${tuiles([['membres', S.comptes, 'Comptes'], ['stats', S.actifs_7j, 'Actifs sur 7 jours'], ['stats', S.actifs_30j, 'Actifs sur 30 jours']])}<div class="grille-accueil"><section class="carte">${graphe('Étudiants actifs, 30 derniers jours', S.actifs_jour, 'actif(s)')}</section><section class="carte">${graphe('Inscriptions, 30 derniers jours', S.inscriptions_jour, 'inscription(s)', 'or')}</section></div>`;
  }
  async function statsVideos(c) {
    const [S, suivi] = await Promise.all([chargerStats(), toutes('etat_etudiant', 'donnees', 'user_id')]);
    if (!c.isConnected) return;
    const courbes = {};
    suivi.forEach(x => Object.entries((x.donnees || {})['ya-visionnage'] || {}).forEach(([id, bits]) => {
      if (typeof bits !== 'string' || !bits.length) return;
      const k = courbes[id] = courbes[id] || { n: 0, seg: new Array(20).fill(0), moy: 0 };
      k.n++; k.moy += (bits.match(/1/g) || []).length / bits.length;
      for (let j = 0; j < 20; j++) { const i = Math.min(bits.length - 1, Math.floor(j / 20 * bits.length)); if (bits[i] === '1') k.seg[j]++; }
    }));
    const courbe = k => `<svg class="courbe" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Visionnage du début à la fin"><polyline points="${k.seg.map((v, i) => `${(i / 19 * 100).toFixed(1)},${(30 - v / k.n * 28).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    const abandon = k => { const i = k.seg.findIndex(v => v / k.n < 0.5); return i < 0 ? 'Regardée en entier par la plupart' : `La moitié décroche vers ${Math.round(i / 20 * 100)} %`; };
    const l = etat.A.videos.map(v => ({ v, fin: (S.videos_terminees || {})[v.id] || 0, k: courbes[v.id] })).sort((a, b) => b.fin - a.fin);
    tableau(c, { id: 'stats-videos', lignes: l, icone: 'video', nom: 'vidéo', noms: 'vidéos', texte: x => x.v.titre + ' ' + nomFormation(x.v.playlist), filtres: [{ cle: 'formation', label: 'Formation', options: [['', 'Toutes les formations']].concat(etat.A.playlists.map(p => [p.id, p.titre])), test: (x, f) => x.v.playlist === f }],
      colonnes: [{ titre: 'Vidéo', cellule: x => `<b>${echap(x.v.titre)}</b>`, tri: x => x.v.titre, classe: 'col-titre' }, { titre: 'Terminée par', cellule: x => x.fin, tri: x => x.fin, classe: 'num' }, { titre: 'Spectateurs', cellule: x => x.k ? x.k.n : '—', tri: x => x.k ? x.k.n : 0, classe: 'num' }, { titre: 'Visionnage moyen', cellule: x => x.k ? Math.round(x.k.moy / x.k.n * 100) + ' %' : '—', tri: x => x.k ? x.k.moy / x.k.n : -1, classe: 'num' }, { titre: 'Début → fin', cellule: x => x.k ? courbe(x.k) : '—' }, { titre: 'Abandon', cellule: x => x.k ? abandon(x.k) : '—' }] });
  }
  async function statsQuiz(c) {
    const S = await chargerStats(), A = etat.A; if (!c.isConnected) return;
    const source = q => q.video ? A.videos.find(v => v.id === q.quiz) : A.notes.find(n => n.id === q.quiz);
    const texteQuestion = q => { const s = source(q), x = s && s.quiz && s.quiz[q.question]; return x ? (x.q || x.question || '') : '(question supprimée)'; };
    const l = (S.quiz || []).filter(q => q.reponses >= 1 && q.fausses > 0).sort((a, b) => b.fausses / b.reponses - a.fausses / a.reponses || b.fausses - a.fausses);
    tableau(c, { id: 'stats-quiz', lignes: l, icone: 'quiz', nom: 'question ratée', noms: 'questions ratées', vide: 'Aucune mauvaise réponse enregistrée.', texte: q => texteQuestion(q) + ' ' + ((source(q) || {}).titre || ''), filtres: [{ cle: 'type', label: 'Type de quiz', options: [['', 'Tous les quiz'], ['video', 'Quiz des vidéos'], ['note', 'Quiz des notes']], test: (q, v) => !!q.video === (v === 'video') }],
      colonnes: [{ titre: 'Question', cellule: q => `<b>${echap(texteQuestion(q))}</b>`, classe: 'col-large' }, { titre: 'Quiz', cellule: q => (q.video ? 'Vidéo : ' : 'Note : ') + echap((source(q) || {}).titre || q.quiz), tri: q => (source(q) || {}).titre || q.quiz }, { titre: 'Ratée', cellule: q => `<b>${Math.round(q.fausses / q.reponses * 100)} %</b>`, tri: q => q.fausses / q.reponses, classe: 'num' }, { titre: 'Réponses', cellule: q => q.fausses + ' / ' + q.reponses, tri: q => q.reponses, classe: 'num' }],
      actions: q => { const s = source(q); if (!s) return ''; const sec = q.video ? 'videos' : 'notes'; return btnIco('crayon', 'Corriger la question', `data-agir="quiz" data-sec="${sec}" data-i="${A[sec].indexOf(s)}"`); } });
  }

  async function afficherSignalements() {
    const sb = etat.sb;
    const { data, error } = await sb.from('signalements').select('id,raison,cree_le,question_id,questions(id,auteur,texte,video_id)').order('cree_le', { ascending: false }).limit(50);
    if (!$('carteSignalements')) return;
    if (error) throw error;
    etat.nb.signalements = data.length; afficherMenu();
    if (!data.length) { $('carteSignalements').innerHTML = `<div class="carte">${vide('valide', 'Aucune question signalée.')}</div>`; return; }
    const titre = id => (etat.A.videos.find(v => v.id === id) || { titre: id }).titre;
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

  const RAISONS_MSG = { spam: 'Spam ou publicité', harcelement: 'Harcèlement ou menace', inapproprie: 'Contenu inapproprié', autre: 'Autre raison' };
  const STATUTS_MSG = { ouvert: 'À traiter', traite: 'Traité', rejete: 'Rejeté' };
  async function afficherSigMsg() {
    const sb = etat.sb;
    const { data, error } = await sb.rpc('admin_signalements_messages');
    if (!$('carteSigMsg')) return;
    if (error) throw error;
    etat.nb.messagerie = (data || []).filter(s => s.statut === 'ouvert').length; afficherMenu();
    if (!data || !data.length) { $('carteSigMsg').innerHTML = `<div class="carte">${vide('valide', 'Aucun message signalé.')}</div>`; return; }
    $('sigMsg').innerHTML = data.map(s => `<li data-sig="${s.id}"><b>${echap(RAISONS_MSG[s.raison] || s.raison)}</b> · ${echap(STATUTS_MSG[s.statut] || s.statut)}
      <br><small>Auteur : ${echap(s.auteur)}${s.auteur_desactive ? ' (compte suspendu)' : ''} · signalé par ${echap(s.signale_par)} · ${new Date(s.cree_le).toLocaleString('fr-FR')}${s.message_supprime ? ' · message supprimé par son auteur' : ''}</small>
      ${s.details ? `<br><small>Précisions : ${echap(s.details)}</small>` : ''}
      <div class="sig-contexte" hidden></div>
      <br><button type="button" class="btn" data-sig-voir="${s.id}">Voir le message</button>
      ${s.statut === 'ouvert' ? `<button type="button" class="btn" data-sig-statut="traite" data-id="${s.id}">Marquer traité</button> <button type="button" class="btn" data-sig-statut="rejete" data-id="${s.id}">Rejeter</button>` : `<button type="button" class="btn" data-sig-statut="ouvert" data-id="${s.id}">Rouvrir</button>`}
      ${s.auteur_id ? `<button type="button" class="btn" data-sig-compte="${s.auteur_id}" data-desactiver="${s.auteur_desactive ? '0' : '1'}">${s.auteur_desactive ? 'Réactiver le compte' : 'Suspendre le compte'}</button>` : ''}</li>`).join('');
    $('sigMsg').querySelectorAll('[data-sig-voir]').forEach(b => b.onclick = async () => {
      const zone = b.closest('li').querySelector('.sig-contexte');
      if (!zone.hidden) { zone.hidden = true; zone.textContent = ''; return; }
      b.disabled = true;
      const { data: r, error: e } = await sb.rpc('admin_contexte_signalement', { p_signalement: Number(b.dataset.sigVoir) });
      b.disabled = false;
      if (e) { alert(messageErreur(e)); return; }
      let liens = [];
      if (r.pieces && r.pieces.length) { const u = await sb.storage.from('chat-pieces').createSignedUrls(r.pieces, 120); liens = (u.data || []).map(x => x.signedUrl).filter(Boolean); }
      zone.innerHTML = `<ol class="historique">${(r.contexte || []).map(m => `<li${m.signale ? ' class="sig-cible"' : ''}><small>${new Date(m.cree_le).toLocaleString('fr-FR')} · <b>${echap(m.type === 'systeme' ? 'Système' : (m.auteur || 'Compte supprimé'))}</b></small><br>${m.supprime ? '<i>Message supprimé</i>' : echap(m.type === 'systeme' ? '' : m.type === 'appel' ? (/"reunion"/.test(m.contenu || '') ? 'Réunion vidéo' : 'Appel manqué') : m.type === 'audio' ? 'Message vocal' : m.contenu || ({ video: 'Vidéo', fichier: 'Document PDF' }[m.type] || ''))}${m.signale && liens.length ? '<br>' + liens.map((l, i) => `<a href="${echap(l)}" target="_blank" rel="noopener noreferrer">${{ audio: 'Écouter le vocal', video: 'Voir la vidéo', fichier: 'Ouvrir le PDF' }[m.type] || 'Image ' + (i + 1)}</a>`).join(' · ') : ''}</li>`).join('')}</ol>`;
      zone.hidden = false;
    });
    $('sigMsg').querySelectorAll('[data-sig-statut]').forEach(b => b.onclick = async () => {
      const r = await sb.rpc('admin_traiter_signalement', { p_signalement: Number(b.dataset.id), p_statut: b.dataset.sigStatut });
      if (r.error) alert(messageErreur(r.error)); afficherSigMsg();
    });
    $('sigMsg').querySelectorAll('[data-sig-compte]').forEach(b => b.onclick = async () => {
      const desactiver = b.dataset.desactiver === '1';
      if (!confirm(desactiver ? 'Suspendre ce compte ? Il ne pourra plus utiliser la messagerie et disparaîtra de la recherche.' : 'Réactiver ce compte ?')) return;
      const r = await sb.rpc('admin_desactiver_compte', { p_user: b.dataset.sigCompte, p_desactiver: desactiver });
      if (r.error) alert(messageErreur(r.error)); afficherSigMsg();
    });
  }

  async function afficher2fa() {
    const sb = etat.sb, zone = $('zone2fa');
    let liste = [];
    try { const { data } = await sb.auth.mfa.listFactors(); liste = (data && data.all) || []; } catch (e) { zone.innerHTML = '<small>Indisponible.</small>'; return; }
    const ok = liste.find(f => f.factor_type === 'totp' && f.status === 'verified');
    if (ok) { zone.innerHTML = '<p>✓ <b>Activée.</b></p>'; return; }
    zone.innerHTML = `<p>⚠️ <b>Désactivée.</b></p>
      <button type="button" class="btn btn-principal" id="activer2fa">Activer</button>`;
    $('activer2fa').onclick = async () => {
      try {
        for (const f of liste.filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
        const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Yousfi Admin', issuer: 'Yousfi Academy' });
        if (error) throw error;
        zone.innerHTML = `<img class="qr2fa" alt="QR" src="${data.totp.qr_code}" width="200" height="200"><p><code>${echap(data.totp.secret)}</code></p>
          <form id="form2fa" class="pile"><input id="code2fa" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
          <button class="btn btn-principal" type="submit">Vérifier et activer</button><p class="erreur" id="erreur2fa" hidden></p></form>`;
        $('form2fa').onsubmit = async e => {
          e.preventDefault();
          const r = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code: $('code2fa').value.trim() });
          if (r.error) { $('erreur2fa').textContent = 'Code incorrect ou expiré : réessayez avec le code affiché maintenant.'; $('erreur2fa').hidden = false; return; }
          afficher2fa();
        };
      } catch (x) { zone.innerHTML = `<p class="erreur">${echap(messageErreur(x))}</p>`; }
    };
  }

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

  async function sauvegarder() {
    const b = $('sauvegarde'); b.disabled = true; b.textContent = 'Préparation…';
    try {
      const tables = ['config_site', 'categories', 'playlists', 'documents', 'notes', 'quiz_questions', 'videos', 'videos_versions', 'reels',
        'profils', 'profils_fiches', 'enseignants', 'demandes_professeurs', 'propositions_lecons', 'avis_formations', 'parrainages', 'parrainage_codes', 'roles_utilisateurs', 'progression_videos', 'tentatives_quiz', 'exercices_reussis', 'reels_aimes', 'questions', 'video_questions', 'etat_etudiant', 'signalements', 'certificats', 'annonces', 'annonces_programmees', 'classement', 'erreurs_client', 'modeles_cad'];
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

  function afficherReglages(c, choix) {
    c.innerHTML = `<div class="carte"><div id="formReglages" class="pile"></div><p class="erreur" id="erreurReglages" role="alert"></p><button type="button" class="btn btn-principal" id="appliquerReglages">Enregistrer</button></div>`;
    const vue = { config: etat.A.config };
    const ctx = formulaire($('formReglages'), REGLAGES.filter(choix), vue, false);
    $('appliquerReglages').onclick = async () => {
      try {
        const cible = copie(vue);
        await appliquerFormulaire(ctx, cible);
        etat.A.config = cible.config;
        majEtat(); afficher(); toast('Réglages enregistrés. Pensez à publier.');
      } catch (e) { $('erreurReglages').textContent = e.message; }
    };
  }

  function nbModifs() {
    if (!etat.base) return 0;
    let n = 0;
    for (const k of new Set(Object.keys(etat.A).concat(Object.keys(etat.base.A)))) {
      const a = etat.A[k], b = etat.base.A[k];
      if (Array.isArray(a) && Array.isArray(b)) {
        const ids = new Set(a.concat(b).map(x => x.id || JSON.stringify(x)));
        let m = 0;
        for (const id of ids) { const x = a.find(y => (y.id || JSON.stringify(y)) === id), y = b.find(z => (z.id || JSON.stringify(z)) === id); if (JSON.stringify(x) !== JSON.stringify(y)) m++; }
        if (!m && JSON.stringify(a) !== JSON.stringify(b)) m++;
        n += m;
      } else if (JSON.stringify(a) !== JSON.stringify(b)) n++;
    }
    return n;
  }
  function majEtat() {
    const n = nbModifs();
    $('enAttente').textContent = n ? n + ' modification' + (n > 1 ? 's' : '') + ' non publiée' + (n > 1 ? 's' : '') : 'Tout est publié';
    $('enAttente').classList.toggle('actif', !!n);
    $('publier').textContent = n ? 'Publier (' + n + ')' : 'Publier';
    $('publier').disabled = !n; $('annuler').disabled = !n;
  }

  async function envoyerFichiers(j) {
    const remplacements = new Map();
    for (const [chemin, blob] of etat.fichiers) {
      if (!JSON.stringify(etat.A).includes(JSON.stringify(chemin))) continue;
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
    const attend = ['playlists', 'videos', 'documents', 'notes', 'reels'].reduce((t, k) => t + (etat.A[k] || []).filter(x => prevu(x) && estModifie({ cle: k }, x)).length, 0);
    if (!confirm(`Publier ${n} modification${n > 1 ? 's' : ''} sur le site et dans l'application ?${attend ? `\nDont ${attend} contenu${attend > 1 ? 's' : ''} programmé${attend > 1 ? 's' : ''}, qui ${attend > 1 ? 'sortiront à leur' : 'sortira à sa'} date.` : ''}`)) return;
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

  const agenda = window.YAAdminAgenda({ $, etat, echap, SECTIONS, SITE, publie, prevu, estModifie, editer, fenetreSortie, heureProposee, lireDate, pourChamp, dateHeure, toutes, ouvrirFenetre, fermerFenetre, actionPage, toast, messageErreur, panne, afficher });

  let rattrape = 0;
  function rattraper() {
    if (Date.now() - rattrape < 60000 || nbModifs()) return;
    if (!['playlists', 'videos', 'documents', 'notes', 'reels'].some(k => (etat.A[k] || []).some(x => prevu(x) && Date.parse(x.publier_le) < Date.now()))) return;
    rattrape = Date.now(); recharger().then(afficher, () => {});
  }

  async function client() {
    if (!etat.sb) etat.sb = await YASupa.charger({ auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    return etat.sb;
  }
  async function recharger() { const A = await YASupa.lire(etat.sb, true); etat.base = { A: copie(A) }; etat.A = copie(A); majEtat(); }
  async function ouvrirSession(session) {
    const sb = await client();
    const r = await sb.rpc('est_admin');
    if (r.error) throw r.error;
    if (!r.data && await codeDemande(sb)) {
      $('formConnexion').hidden = true; $('formCode').hidden = false; $('codeAdmin').focus(); return;
    }
    if (!r.data) { await sb.auth.signOut(); throw new Error('Ce compte n’a pas le rôle admin. Seul le fondateur peut ouvrir Yousfi Admin.'); }
    const { data: p } = await sb.from('profils').select('nom').eq('id', session.user.id).maybeSingle();
    etat.login = (p && p.nom) || session.user.email;
    etat.email = session.user.email || ''; etat.moi = session.user.id;
    await recharger(); etat.filtre = '__tout__';
    $('avatar').hidden = true; $('compte').hidden = false; $('publierZone').hidden = false; $('menuBtn').hidden = false;
    $('ecranConnexion').hidden = true; $('ecranAdmin').hidden = false;
    document.documentElement.classList.add('connecte');
    majEtat(); afficher(); if (etat.section !== 'accueil') actualiserCompteurs();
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
    const etroit = matchMedia('(max-width: 900px)'), tiroir = o => { $('menu').classList.toggle('ouvert', o); $('menuVoile').hidden = !o; $('menuBtn').setAttribute('aria-expanded', o); $('menu').inert = etroit.matches && !o; };
    $('menuBtn').onclick = () => tiroir(!$('menu').classList.contains('ouvert'));
    $('menuVoile').onclick = () => tiroir(false);
    etroit.addEventListener('change', () => tiroir(false)); tiroir(false);
    window.addEventListener('hashchange', () => { tiroir(false); if (etat.A) { afficher(); const h = document.querySelector('.entete h1'); if (h) h.focus({ preventScroll: true }); } });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (!$('voile').hidden) fermerFenetre(); else if ($('menu').classList.contains('ouvert')) { tiroir(false); $('menuBtn').focus(); } return; }
      if (e.key !== 'Tab' || $('voile').hidden) return;
      const l = [...$('fenetre').querySelectorAll('a[href], button, input, select, textarea, summary')].filter(x => !x.disabled && x.offsetParent), a = l[0], z = l[l.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    document.addEventListener('click', e => {
      if (e.target.closest('#replier')) { const h = document.documentElement, r = h.toggleAttribute('data-menu-reduit'); $('replier').setAttribute('aria-pressed', r); try { localStorage.setItem('ya-admin-menu', r ? 'reduit' : ''); } catch (x) {} return; }
      const m = e.target.closest('#menu a'); if (m) { if (m.getAttribute('href') === location.hash) tiroir(false); return; }
      const b = e.target.closest('[data-agir]'); if (!b) return;
      const sec = b.dataset.sec, i = +b.dataset.i, a = b.dataset.agir;
      if (a === 'editer') editer(sec, i);
      else if (a === 'quiz') editer(sec, i, 'quiz');
      else if (a === 'supprimer') supprimer(sec, i);
      else if (a === 'statut') changerStatut(sec, i);
      else if (a === 'sortie') fenetreSortie(sec, i);
      else deplacer(sec, i, a === 'monter' ? -1 : 1);
    });
    $('fenetreFermer').onclick = $('fenetreAnnuler').onclick = fermerFenetre;
    window.addEventListener('beforeunload', e => { if (etat.base && nbModifs()) { e.preventDefault(); e.returnValue = ''; } });

    client().then(sb => sb.auth.getSession()).then(({ data }) => { if (data && data.session) return ouvrirSession(data.session); })
      .catch(x => { const err = $('erreurConnexion'); err.textContent = messageErreur(x); err.hidden = false; });
  }

  function appliquerTheme(clair) {
    const h = document.documentElement;
    h.dataset.theme = clair ? 'light' : 'dark'; h.toggleAttribute('data-noir', !clair);
    try { localStorage.setItem('ya-theme', clair ? 'light' : 'noir'); } catch (e) {}
  }
  $('themeAdmin').addEventListener('click', () => appliquerTheme(document.documentElement.dataset.theme !== 'light'));

  window.YAAdmin = { slug, idYoutube, etat: () => etat, nbModifs };
  demarrer();
})();
