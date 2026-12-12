/* =====================================================================
   YOUSFI ADMIN — application d'administration de Yousfi Academy

   Sécurité : le site n'a pas de serveur. Tout passe par l'API GitHub avec
   un jeton personnel du fondateur (compte FONDATEUR, droit d'écriture sur
   le dépôt). Sans ce jeton, la page ne peut rien lire de privé ni publier.

   Fonctionnement :
   1. À la connexion, l'application lit data/academy-data.js et
      manifest.webmanifest tels qu'ils sont sur GitHub.
   2. Toutes les modifications se font sur une copie, dans le navigateur.
   3. « Publier » envoie tout en UN seul commit : fichier de données régénéré,
      manifeste, nouveaux fichiers (vidéos, miniatures, PDF, images),
      suppression des fichiers devenus inutiles, et sw.js avec un numéro de
      version augmenté. GitHub Pages republie le site en 1 à 3 minutes et
      l'application Android suit automatiquement.
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  Réglages                                                            */
  /* ------------------------------------------------------------------ */
  const DEPOT = { proprietaire: 'waladmr', nom: 'wala-s_portfolio', branche: 'main' };
  const FONDATEUR = 'waladmr';
  const SITE = 'https://waladmr.github.io/wala-s_portfolio/';
  const F_DONNEES = 'data/academy-data.js', F_MANIFESTE = 'manifest.webmanifest', F_SW = 'sw.js';
  const TAILLE_MAX = 95 * 1024 * 1024;           // l'API GitHub refuse au-delà de 100 Mo
  const CLE_JETON = 'ya-admin-jeton';
  const API = 'https://api.github.com';
  // Dossiers dont les fichiers peuvent être effacés automatiquement s'ils ne servent plus
  const DOSSIERS_GERES = ['videos/', 'documents/fiches/', 'assets/images/admin/'];

  const $ = id => document.getElementById(id);
  const etat = {
    jeton: '', login: '',
    base: null,          // { sha, A, manifeste, srcSW } : version publiée
    A: null,             // copie de travail de window.ACADEMY
    manifeste: null,     // copie de travail du manifeste
    fichiers: new Map(), // chemin → Blob en attente d'envoi
    section: 'accueil', filtre: ''
  };

  /* ------------------------------------------------------------------ */
  /*  API GitHub                                                          */
  /* ------------------------------------------------------------------ */
  async function gh(chemin, options = {}) {
    const r = await fetch(API + chemin, {
      ...options,
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + etat.jeton,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      },
      cache: 'no-store'
    });
    if (!r.ok) {
      let msg = r.status + ' ' + r.statusText;
      try { const j = await r.json(); if (j.message) msg = j.message + ' (' + r.status + ')'; } catch (e) {}
      const err = new Error(msg); err.status = r.status; throw err;
    }
    return r.status === 204 ? null : r.json();
  }
  const depot = c => `/repos/${DEPOT.proprietaire}/${DEPOT.nom}${c}`;
  async function lireTexte(chemin, ref) {
    const j = await gh(depot(`/contents/${chemin}?ref=${ref}`));
    return base64VersTexte(j.content.replace(/\n/g, ''));
  }
  async function shaBranche() { return (await gh(depot(`/git/ref/heads/${DEPOT.branche}`))).object.sha; }

  /** Envoie plusieurs fichiers (ajout, remplacement, suppression) en un seul commit. */
  async function commit(fichiers, message, journal) {
    const parent = await shaBranche();
    if (etat.base && parent !== etat.base.sha) {
      const e = new Error('Le site a été modifié ailleurs depuis votre connexion.'); e.conflit = true; throw e;
    }
    const cp = await gh(depot(`/git/commits/${parent}`));
    const arbre = [];
    for (const f of fichiers) {
      if (f.supprimer) { journal('Suppression de ' + f.chemin); arbre.push({ path: f.chemin, mode: '100644', type: 'blob', sha: null }); continue; }
      journal(`Envoi de ${f.chemin}${f.taille ? ' (' + taille(f.taille) + ')' : ''}…`);
      const b = await gh(depot('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: f.base64, encoding: 'base64' }) });
      arbre.push({ path: f.chemin, mode: '100644', type: 'blob', sha: b.sha });
    }
    journal('Enregistrement…');
    const t = await gh(depot('/git/trees'), { method: 'POST', body: JSON.stringify({ base_tree: cp.tree.sha, tree: arbre }) });
    const c = await gh(depot('/git/commits'), { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [parent] }) });
    await gh(depot(`/git/refs/heads/${DEPOT.branche}`), { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) });
    return c.sha;
  }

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
    return /^https?:/.test(chemin) ? chemin : chemin;
  }

  /* ------------------------------------------------------------------ */
  /*  Fichier de données : lecture et régénération                        */
  /* ------------------------------------------------------------------ */
  function evaluerDonnees(source) {
    const w = {};
    new Function('window', source)(w);
    if (!w.ACADEMY || !Array.isArray(w.ACADEMY.videos)) throw new Error('Fichier de données illisible');
    return w.ACADEMY;
  }

  const ENTETE =
`/* =====================================================================
   YOUSFI ACADEMY — CONTENU ET RÉGLAGES
   Ce fichier est géré par l'application Yousfi Admin (admin.html).
   Il peut aussi être modifié à la main en gardant la même structure.
   ===================================================================== */
`;
  const COMMENTAIRES = {
    config: 'Réglages : fondateur, commentaires (Giscus), Professeur IA',
    categories: 'Thèmes',
    playlists: 'Formations (playlists). Une vidéo appartient à une formation par son champ « playlist ».',
    videos: 'Vidéos. youtube = identifiant YouTube, ou video = fichier .mp4 du site. Sans les deux : « Bientôt disponible ».',
    documents: 'Fiches PDF',
    reels: 'Reels du Mechanical Hub : vidéos verticales courtes (MP4 ou YouTube Shorts)',
    notes: 'Notes de cours (HTML) et quiz'
  };
  const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
  function chaine(s) {
    if (s.includes('\n')) return '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';
    const esc = x => x.replace(/\\/g, '\\\\').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
    if (s.includes("'") && !s.includes('"')) return '"' + esc(s) + '"';
    return "'" + esc(s).replace(/'/g, "\\'") + "'";
  }
  function js(v, ind) {
    const pad = ' '.repeat(ind);
    if (typeof v === 'string') return chaine(v);
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (v == null) return 'null';
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      const it = v.map(x => js(x, ind + 2)), l = '[' + it.join(', ') + ']';
      if (!it.some(s => s.includes('\n')) && l.length + ind < 110) return l;
      return '[\n' + it.map(s => pad + '  ' + s).join(',\n') + '\n' + pad + ']';
    }
    const k = Object.keys(v);
    if (!k.length) return '{}';
    const p = k.map(c => (IDENT.test(c) ? c : chaine(c)) + ': ' + js(v[c], ind + 2)), l = '{ ' + p.join(', ') + ' }';
    if (!p.some(s => s.includes('\n')) && l.length + ind < 130) return l;
    return '{\n' + p.map(s => pad + '  ' + s).join(',\n') + '\n' + pad + '}';
  }
  function genererDonnees(A) {
    const ordre = ['config', 'categories', 'playlists', 'videos', 'documents', 'reels', 'notes'];
    const cles = ordre.filter(k => k in A).concat(Object.keys(A).filter(k => !ordre.includes(k)));
    const corps = cles.map(k => (COMMENTAIRES[k] ? `  /* ---------- ${COMMENTAIRES[k]} ---------- */\n` : '') + `  ${k}: ${js(A[k], 2)}`).join(',\n\n');
    const src = ENTETE + 'window.ACADEMY = {\n\n' + corps + '\n};\n';
    // Vérification : le fichier produit redonne exactement les mêmes données
    if (JSON.stringify(evaluerDonnees(src)) !== JSON.stringify(A)) throw new Error('Vérification du fichier de données échouée : rien n’a été publié.');
    return src;
  }
  function augmenterVersionSW(src) {
    let v = null;
    const s = src.replace(/(const VERSION = ')ya-v(\d+)(';)/, (m, a, n, b) => { v = 'ya-v' + (+n + 1); return a + v + b; });
    if (!v) throw new Error('Numéro de version introuvable dans sw.js');
    return { source: s, version: v };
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
      resume: v => [v.niveau, v.duree, v.video ? 'MP4' : v.youtube ? 'YouTube' : 'bientôt disponible'].filter(Boolean).join(' · '),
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
        { cle: 'document', label: 'Fiche PDF liée', type: 'select', options: optDocuments, demi: true, facultatif: true }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', playlist: etat.filtre || '', niveau: 'Intermédiaire', duree: '', youtube: '', video: '', miniature: '', description: '' }),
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
        { cle: 'categorie', label: 'Thème', type: 'select', options: optCategories, demi: true },
        { cle: 'date', label: 'Date de publication', type: 'date', demi: true },
        { cle: 'video', label: 'Fichier vidéo verticale (MP4, format 9:16)', type: 'video', portrait: true, dossier: 'videos/reels/', aide: '95 Mo maximum. Idéalement moins d’une minute.' },
        { cle: 'youtube', label: 'Ou lien YouTube Shorts', type: 'youtube', aide: 'Laisser vide si le reel est un fichier MP4.' },
        { cle: 'duree', label: 'Durée (m:ss)', type: 'text', demi: true },
        { cle: 'miniature', label: 'Miniature', type: 'image', aide: 'Facultatif : remplace l’image tirée de la vidéo.', chemin: (r, e) => 'videos/reels/' + r.id + '.' + e },
        { cle: 'description', label: 'Légende', type: 'textarea' }
      ],
      nouveau: () => ({ id: '', titre: '', categorie: (etat.A.categories[0] || {}).id || '', date: new Date().toISOString().slice(0, 10), duree: '', youtube: '', video: '', miniature: '', description: '' })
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
    { cle: 'config.formateur.lien', label: 'Lien « Voir le portfolio »', type: 'text' },
    { groupe: 'Commentaires partagés (Giscus)' },
    { cle: 'config.giscus.repo', label: 'Dépôt', type: 'text', demi: true },
    { cle: 'config.giscus.repoId', label: 'Repo ID', type: 'text', demi: true },
    { cle: 'config.giscus.category', label: 'Catégorie', type: 'text', demi: true },
    { cle: 'config.giscus.categoryId', label: 'Category ID', type: 'text', demi: true, aide: 'Vide = commentaires gardés sur l’appareil du visiteur. Valeur donnée par giscus.app.' },
    { groupe: 'Professeur IA' },
    { cle: 'config.ia.endpoint', label: 'Adresse du serveur IA', type: 'text', aide: 'Vide = recherche dans les cours sans serveur. Voir serveur/professeur-ia-worker.js.' },
    { groupe: 'Application (nom, icône et couleurs à l’installation)' },
    { cle: 'manifeste.name', label: 'Nom de l’application', type: 'text', demi: true },
    { cle: 'manifeste.short_name', label: 'Nom court (sous l’icône)', type: 'text', demi: true },
    { cle: 'manifeste.description', label: 'Description', type: 'textarea' },
    { cle: 'manifeste.theme_color', label: 'Couleur de la barre', type: 'color', demi: true },
    { cle: 'manifeste.background_color', label: 'Couleur de fond au démarrage', type: 'color', demi: true }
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
        if (choisi && choisi.size > TAILLE_MAX) { alert('Fichier trop lourd (' + taille(choisi.size) + ') : 95 Mo maximum.'); inp.value = ''; choisi = null; }
        nv.hidden = !choisi; if (choisi) nv.textContent = '✓ ' + choisi.name + ' (' + taille(choisi.size) + ') sera envoyé à la publication';
      };
      return { el: box, fichier: () => choisi, lire: () => valeur || '' };
    }
    if (t === 'video') {
      box.innerHTML = lib + `<div class="fichier"><span class="actuel"></span><input type="file" accept="video/mp4"><span class="nouveau" hidden></span>
        <video playsinline muted controls hidden></video>
        <div class="miniature-zone pile" hidden><canvas width="${def.portrait ? 360 : 640}" height="${def.portrait ? 640 : 360}"></canvas>
        <label class="champ">Moment de la miniature <input type="range" min="0" max="100" value="96"></label></div></div>`;
      const act = box.querySelector('.actuel'), inp = box.querySelector('input[type=file]'), nv = box.querySelector('.nouveau');
      const vid = box.querySelector('video'), zone = box.querySelector('.miniature-zone'), cv = box.querySelector('canvas'), cur = box.querySelector('input[type=range]');
      act.textContent = valeur ? 'Actuel : ' + valeur : 'Aucun fichier';
      let choisi = null;
      const dessiner = () => new Promise(res => {
        const fin = () => { vid.removeEventListener('seeked', fin); const g = cv.getContext('2d'), r = Math.min(cv.width / vid.videoWidth, cv.height / vid.videoHeight), w = vid.videoWidth * r, h = vid.videoHeight * r; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(vid, (cv.width - w) / 2, (cv.height - h) / 2, w, h); res(); };
        vid.addEventListener('seeked', fin); vid.currentTime = Math.max(0, Math.min(vid.duration * cur.value / 100, vid.duration - 0.1));
      });
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        if (f.size > TAILLE_MAX) { alert('Vidéo trop lourde (' + taille(f.size) + '). 95 Mo maximum : réduisez la qualité ou utilisez YouTube.'); inp.value = ''; return; }
        choisi = f; nv.hidden = false; nv.textContent = '✓ ' + f.name + ' (' + taille(f.size) + ') sera envoyée à la publication';
        vid.src = URL.createObjectURL(f); vid.hidden = false; zone.hidden = false;
        vid.onloadedmetadata = () => { if (ctx.champs.duree) ctx.champs.duree.input.value = mmss(vid.duration); dessiner(); };
      };
      cur.oninput = () => { if (choisi) dessiner(); };
      return { el: box, fichier: () => choisi, miniature: () => choisi ? new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85)) : null, lire: () => valeur || '' };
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
      if (d.type === 'video') {
        const f = c.fichier();
        if (f) {
          const dos = d.dossier || dossierVideos(cible.playlist), chemin = dos + cible.id + '.mp4';
          etat.fichiers.set(chemin, f); definir(cible, cle, chemin); cible.youtube = '';
          const imgPerso = ctx.champs.miniature && ctx.champs.miniature.fichier();
          if (!imgPerso) { const m = await c.miniature(); const cm = dos + cible.id + '.jpg'; etat.fichiers.set(cm, m); cible.miniature = cm; }
        }
      } else if (d.type === 'fichier' || d.type === 'image') {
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
    c.innerHTML = `<div class="entete"><h1>Bonjour ${echap(etat.login)} 👋</h1></div>
      <div class="tuiles">${tuile('videos', A.videos.length, 'vidéos')}${tuile('playlists', A.playlists.length, 'formations')}${tuile('documents', A.documents.length, 'fiches PDF')}${tuile('notes', A.notes.length, 'notes de cours')}${tuile('reels', (A.reels || []).length, 'reels')}${tuile('notes', A.notes.reduce((n, x) => n + (x.quiz || []).length, 0), 'questions de quiz')}</div>
      <div class="carte"><h2>Dernières publications</h2><ul class="historique" id="historique"><li><small>Chargement…</small></li></ul>
      <div class="liens-rapides"><a class="btn" href="${SITE}academy.html" target="_blank" rel="noopener">Voir le site</a>
      <a class="btn" href="https://github.com/${DEPOT.proprietaire}/${DEPOT.nom}/actions" target="_blank" rel="noopener">État de la mise en ligne</a>
      <a class="btn" href="https://github.com/${DEPOT.proprietaire}/${DEPOT.nom}" target="_blank" rel="noopener">Dépôt GitHub</a></div></div>`;
    try {
      const l = await gh(depot('/commits?per_page=8'));
      $('historique').innerHTML = l.map(x => `<li>${echap(x.commit.message.split('\n')[0])}<br><small>${new Date(x.commit.author.date).toLocaleString('fr-FR')} · ${echap(x.commit.author.name)}</small></li>`).join('');
    } catch (e) { $('historique').innerHTML = '<li><small>Historique indisponible.</small></li>'; }
  }

  function afficherReglages(c) {
    c.innerHTML = `<div class="entete"><h1>⚙ Réglages et application</h1><div class="droite"><button type="button" class="btn btn-principal" id="appliquerReglages">Enregistrer les réglages</button></div></div><div class="carte pile" id="formReglages"></div><p class="erreur" id="erreurReglages"></p>`;
    const vue = { config: etat.A.config, manifeste: etat.manifeste };
    const ctx = formulaire($('formReglages'), REGLAGES, vue, false);
    $('appliquerReglages').onclick = async () => {
      try {
        const cible = copie(vue);
        await appliquerFormulaire(ctx, cible);
        etat.A.config = cible.config; etat.manifeste = cible.manifeste;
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
        for (const id of ids) { const x = a.find(y => (y.id || JSON.stringify(y)) === id), y = b.find(z => (z.id || JSON.stringify(z)) === id); if (JSON.stringify(x) !== JSON.stringify(y)) n++; }
        if (!n && JSON.stringify(a) !== JSON.stringify(b)) n++;   // seulement l'ordre a changé
      } else if (JSON.stringify(a) !== JSON.stringify(b)) n++;
    }
    if (JSON.stringify(etat.manifeste) !== JSON.stringify(etat.base.manifeste)) n++;
    return n;
  }
  function majEtat() {
    const n = nbModifs();
    $('enAttente').textContent = n ? n + ' modification' + (n > 1 ? 's' : '') + ' non publiée' + (n > 1 ? 's' : '') : 'Tout est publié';
    $('enAttente').classList.toggle('actif', !!n);
    $('publier').disabled = !n; $('annuler').disabled = !n;
  }

  /** Chemins de fichiers utilisés par les données (vidéos, miniatures, PDF, photo). */
  function fichiersUtilises(A) {
    const s = new Set();
    A.videos.forEach(v => { if (v.video) s.add(v.video); if (v.miniature) s.add(v.miniature); });
    A.documents.forEach(d => d.fichier && s.add(d.fichier));
    (A.reels || []).forEach(r => { if (r.video) s.add(r.video); if (r.miniature) s.add(r.miniature); });
    const p = obtenir(A, 'config.formateur.photo'); if (p) s.add(p);
    return s;
  }

  async function publierTout() {
    const n = nbModifs(); if (!n) return;
    if (!confirm(`Publier ${n} modification${n > 1 ? 's' : ''} sur le site et dans l'application ?`)) return;
    const fen = $('contenu'); fen.insertAdjacentHTML('afterbegin', '<ol class="journal" id="journalPub"></ol>');
    const j = (t, cl) => { const li = document.createElement('li'); li.textContent = t; if (cl) li.className = cl; $('journalPub').appendChild(li); li.scrollIntoView({ block: 'nearest' }); };
    $('publier').disabled = true;
    try {
      j('Préparation…');
      const fichiers = [], utilises = fichiersUtilises(etat.A), avant = fichiersUtilises(etat.base.A);
      for (const [chemin, blob] of etat.fichiers) if (utilises.has(chemin)) fichiers.push({ chemin, base64: await blobVersBase64(blob), taille: blob.size });
      for (const chemin of avant) if (!utilises.has(chemin) && !etat.fichiers.has(chemin) && DOSSIERS_GERES.some(d => chemin.startsWith(d))) fichiers.push({ chemin, supprimer: true });
      if (JSON.stringify(etat.A) !== JSON.stringify(etat.base.A)) fichiers.push({ chemin: F_DONNEES, base64: texteVersBase64(genererDonnees(etat.A)) });
      if (JSON.stringify(etat.manifeste) !== JSON.stringify(etat.base.manifeste)) fichiers.push({ chemin: F_MANIFESTE, base64: texteVersBase64(JSON.stringify(etat.manifeste, null, 2) + '\n') });
      const sw = augmenterVersionSW(etat.base.srcSW);
      fichiers.push({ chemin: F_SW, base64: texteVersBase64(sw.source) });
      const sha = await commit(fichiers, messageCommit(), j);
      j(`✓ Publié (${sha.slice(0, 7)}). Le site et l'application seront à jour dans 1 à 3 minutes.`, 'ok');
      etat.base = { sha, A: copie(etat.A), manifeste: copie(etat.manifeste), srcSW: sw.source };
      etat.fichiers.clear(); majEtat(); setTimeout(afficher, 2500);
    } catch (e) {
      j('✗ ' + messageErreur(e), 'ko'); $('publier').disabled = false;
    }
  }
  function messageCommit() {
    const parties = [];
    for (const [nom, S] of Object.entries(SECTIONS)) {
      const a = etat.A[S.cle], b = etat.base.A[S.cle] || [];
      const id = x => S.sansId ? JSON.stringify(x) : x.id, nom1 = x => x.titre || x.nom;
      const ajoutes = a.filter(x => !b.some(y => id(y) === id(x))), retires = b.filter(y => !a.some(x => id(x) === id(y)));
      const modifies = a.filter(x => { const y = b.find(z => id(z) === id(x)); return y && JSON.stringify(y) !== JSON.stringify(x); });
      ajoutes.forEach(x => parties.push('Ajouter « ' + nom1(x) + ' »'));
      modifies.forEach(x => parties.push('Modifier « ' + nom1(x) + ' »'));
      retires.forEach(x => parties.push('Supprimer « ' + nom1(x) + ' »'));
    }
    if (JSON.stringify(etat.A.config) !== JSON.stringify(etat.base.A.config) || JSON.stringify(etat.manifeste) !== JSON.stringify(etat.base.manifeste)) parties.push('Mettre à jour les réglages');
    if (!parties.length) parties.push('Réorganiser le contenu');
    return parties.length === 1 ? parties[0] : 'Mise à jour de l’Academy (' + parties.length + ' changements)\n\n- ' + parties.join('\n- ');
  }
  function messageErreur(err) {
    if (err.conflit) return err.message + ' Rechargez la page (vos modifications non publiées seront perdues) puis recommencez.';
    if (err.status === 401) return 'Jeton refusé ou expiré : déconnectez-vous et créez un nouveau jeton.';
    if (err.status === 403) return "Accès refusé : le jeton n'a pas la permission Contents « Read and write ».";
    if (err.status === 422 && /fast forward/i.test(err.message)) return "Le site a été modifié pendant l'envoi. Rechargez la page et recommencez.";
    if (err.status === 413) return 'Fichier trop lourd pour GitHub (100 Mo maximum).';
    return err.message || String(err);
  }

  /* ------------------------------------------------------------------ */
  /*  Connexion                                                           */
  /* ------------------------------------------------------------------ */
  async function connecter(jeton, souvenir) {
    etat.jeton = jeton.trim();
    const moi = await gh('/user');
    if (moi.login.toLowerCase() !== FONDATEUR.toLowerCase()) throw new Error('Ce jeton appartient au compte « ' + moi.login + ' ». Seul le fondateur peut administrer la plateforme.');
    const repo = await gh(depot(''));
    if (repo.permissions && !repo.permissions.push) throw new Error("Ce jeton n'a pas le droit d'écrire dans le dépôt (permission Contents : Read and write).");
    (souvenir ? localStorage : sessionStorage).setItem(CLE_JETON, etat.jeton);
    etat.login = moi.login;
    const sha = await shaBranche();
    const [d, m, s] = await Promise.all([lireTexte(F_DONNEES, sha), lireTexte(F_MANIFESTE, sha), lireTexte(F_SW, sha)]);
    const A = evaluerDonnees(d);
    ['categories', 'playlists', 'videos', 'documents', 'reels', 'notes'].forEach(k => { if (!Array.isArray(A[k])) A[k] = []; });
    if (!A.config) A.config = {};
    etat.base = { sha, A: copie(A), manifeste: JSON.parse(m), srcSW: s };
    etat.A = copie(A); etat.manifeste = JSON.parse(m); etat.filtre = '__tout__';
    $('avatar').src = moi.avatar_url; $('compte').hidden = false; $('publierZone').hidden = false; $('menuBtn').hidden = false;
    $('ecranConnexion').hidden = true; $('ecranAdmin').hidden = false;
    majEtat(); afficher();
  }
  function deconnecter() {
    if (nbModifs() && !confirm('Des modifications ne sont pas publiées. Se déconnecter quand même ?')) return;
    localStorage.removeItem(CLE_JETON); sessionStorage.removeItem(CLE_JETON); etat.base = null; location.reload();
  }

  /* ------------------------------------------------------------------ */
  /*  Branchements                                                        */
  /* ------------------------------------------------------------------ */
  function demarrer() {
    $('formConnexion').addEventListener('submit', async e => {
      e.preventDefault();
      const err = $('erreurConnexion'); err.hidden = true;
      try { await connecter($('jeton').value, $('seSouvenir').checked); $('jeton').value = ''; }
      catch (x) { etat.jeton = ''; err.textContent = messageErreur(x); err.hidden = false; }
    });
    $('deconnexion').onclick = deconnecter;
    $('publier').onclick = publierTout;
    $('annuler').onclick = () => {
      if (!confirm('Abandonner toutes les modifications non publiées ?')) return;
      etat.A = copie(etat.base.A); etat.manifeste = copie(etat.base.manifeste); etat.fichiers.clear(); majEtat(); afficher();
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

    const memo = localStorage.getItem(CLE_JETON) || sessionStorage.getItem(CLE_JETON);
    if (memo) connecter(memo, !!localStorage.getItem(CLE_JETON)).catch(() => { localStorage.removeItem(CLE_JETON); sessionStorage.removeItem(CLE_JETON); etat.jeton = ''; });
  }

  // Fonctions exposées pour les tests automatiques (aucun accès au jeton)
  window.YAAdmin = { genererDonnees, evaluerDonnees, augmenterVersionSW, slug, idYoutube, etat: () => etat, nbModifs };
  demarrer();
})();
