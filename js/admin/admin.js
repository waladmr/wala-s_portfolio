/* =====================================================================
   YOUSFI ACADEMY — administration (admin.html)

   Sécurité : le site n'a pas de serveur. Tout passe par l'API GitHub avec
   un jeton personnel du fondateur. Sans jeton valide du compte FONDATEUR
   ayant le droit d'écriture sur le dépôt, la page ne peut rien publier.

   Une publication = un seul « commit » sur GitHub, qui contient :
     - la vidéo (videos/<playlist>/<nom>.mp4) et sa miniature (.jpg)
     - data/academy-data.js mis à jour (nouvelle entrée, et la playlist si elle est nouvelle)
     - sw.js avec le numéro de version augmenté (les visiteurs reçoivent la mise à jour)
   GitHub Pages republie ensuite le site (1 à 3 minutes) ; l'application suit automatiquement.
   ===================================================================== */
(function () {
  'use strict';

  const DEPOT = { proprietaire: 'waladmr', nom: 'wala-s_portfolio', branche: 'main' };
  const FONDATEUR = 'waladmr';
  const FICHIER_DONNEES = 'data/academy-data.js';
  const FICHIER_SW = 'sw.js';
  const TAILLE_MAX = 95 * 1024 * 1024;        // l'API GitHub refuse les fichiers de plus de 100 Mo
  const CLE_JETON = 'ya-admin-jeton';
  const API = 'https://api.github.com';

  const $ = id => document.getElementById(id);
  const etat = { jeton: '', donnees: null, video: null, miniatureImage: null, dureeSec: 0 };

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
  const depot = chemin => `/repos/${DEPOT.proprietaire}/${DEPOT.nom}${chemin}`;

  /** Lit un fichier texte du dépôt tel qu'il est dans le commit donné. */
  async function lireTexte(chemin, ref) {
    const j = await gh(depot(`/contents/${chemin}?ref=${ref}`));
    return base64VersTexte(j.content.replace(/\n/g, ''));
  }

  /** Publie plusieurs fichiers (ajout, remplacement, suppression) en un seul commit. */
  async function publier(fichiers, message, journal) {
    const ref = await gh(depot(`/git/ref/heads/${DEPOT.branche}`));
    const parent = ref.object.sha;
    const commitParent = await gh(depot(`/git/commits/${parent}`));
    const arbre = [];
    for (const f of fichiers) {
      if (f.supprimer) { arbre.push({ path: f.chemin, mode: '100644', type: 'blob', sha: null }); continue; }
      journal(`Envoi de ${f.chemin}${f.taille ? ' (' + Mo(f.taille) + ')' : ''}…`);
      const blob = await gh(depot('/git/blobs'), { method: 'POST', body: JSON.stringify({ content: f.base64, encoding: 'base64' }) });
      arbre.push({ path: f.chemin, mode: '100644', type: 'blob', sha: blob.sha });
    }
    journal('Enregistrement des modifications…');
    const nouvelArbre = await gh(depot('/git/trees'), { method: 'POST', body: JSON.stringify({ base_tree: commitParent.tree.sha, tree: arbre }) });
    const commit = await gh(depot('/git/commits'), { method: 'POST', body: JSON.stringify({ message, tree: nouvelArbre.sha, parents: [parent] }) });
    // force: false → si quelqu'un a publié entre-temps, GitHub refuse au lieu d'écraser
    await gh(depot(`/git/refs/heads/${DEPOT.branche}`), { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
    return commit.sha;
  }

  /* ------------------------------------------------------------------ */
  /*  Encodage                                                            */
  /* ------------------------------------------------------------------ */
  function octetsVersBase64(octets) {
    let s = '';
    for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode.apply(null, octets.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const texteVersBase64 = t => octetsVersBase64(new TextEncoder().encode(t));
  function base64VersTexte(b64) {
    const bin = atob(b64); const o = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(o);
  }
  async function blobVersBase64(blob) { return octetsVersBase64(new Uint8Array(await blob.arrayBuffer())); }
  const Mo = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';

  /* ------------------------------------------------------------------ */
  /*  Lecture et modification de data/academy-data.js                     */
  /* ------------------------------------------------------------------ */
  /** Exécute le fichier de données dans un bac à sable et renvoie l'objet ACADEMY. */
  function evaluerDonnees(source) {
    const fenetre = {};
    new Function('window', source)(fenetre);
    if (!fenetre.ACADEMY || !Array.isArray(fenetre.ACADEMY.videos)) throw new Error('Fichier de données illisible');
    return fenetre.ACADEMY;
  }

  /** Trouve la fin (indice du crochet/accolade fermant) en ignorant chaînes et commentaires. */
  function finBloc(src, debut) {
    const ouvrant = src[debut], fermant = ouvrant === '[' ? ']' : '}';
    let prof = 0;
    for (let i = debut; i < src.length; i++) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 1; continue; }
      if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
      if (c === "'" || c === '"' || c === '`') {
        for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
        continue;
      }
      if (c === '[' || c === '{') prof++;
      else if (c === ']' || c === '}') { prof--; if (prof === 0) { if (c !== fermant) break; return i; } }
    }
    throw new Error('Structure du fichier de données inattendue');
  }

  /** Renvoie { debut, fin, entrees: [{debut, fin, id, playlist}] } pour un tableau « cle: [ … ] ». */
  function tableau(src, cle) {
    const m = new RegExp('\\n\\s*' + cle + ':\\s*\\[').exec(src);
    if (!m) throw new Error('Liste « ' + cle + ' » introuvable');
    const debut = m.index + m[0].length - 1, fin = finBloc(src, debut);
    const entrees = [];
    for (let i = debut + 1; i < fin; i++) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 1; continue; }
      if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
      if (c === '{') {
        const f = finBloc(src, i), txt = src.slice(i, f + 1);
        const id = (/\bid:\s*(['"])(.*?)\1/.exec(txt) || [])[2];
        const pl = (/\bplaylist:\s*(['"])(.*?)\1/.exec(txt) || [])[2];
        entrees.push({ debut: i, fin: f, id, playlist: pl });
        i = f;
      }
    }
    return { debut, fin, entrees };
  }

  const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ').trim() + "'";

  /** Insère un objet après l'entrée « apres » (ou en fin de tableau). */
  function inserer(src, tab, apres, texte) {
    if (apres) return src.slice(0, apres.fin + 1) + ',\n    ' + texte + src.slice(apres.fin + 1);
    const dernier = tab.entrees[tab.entrees.length - 1];
    if (dernier) return src.slice(0, dernier.fin + 1) + ',\n    ' + texte + src.slice(dernier.fin + 1);
    return src.slice(0, tab.debut + 1) + '\n    ' + texte + '\n  ' + src.slice(tab.debut + 1);
  }

  function ajouterVideo(src, v, nouvellePlaylist) {
    if (nouvellePlaylist) {
      const pls = tableau(src, 'playlists');
      const txt = `{ id: ${q(nouvellePlaylist.id)}, titre: ${q(nouvellePlaylist.titre)}, categorie: ${q(nouvellePlaylist.categorie)},\n` +
        `      description: ${q(nouvellePlaylist.description)},\n      objectifs: [] }`;
      src = inserer(src, pls, null, txt);
    }
    const vids = tableau(src, 'videos');
    const memePlaylist = vids.entrees.filter(e => e.playlist === v.playlist);
    const txt = `{ id: ${q(v.id)}, titre: ${q(v.titre)}, categorie: ${q(v.categorie)}, playlist: ${q(v.playlist)},\n` +
      `      niveau: ${q(v.niveau)}, duree: ${q(v.duree)}, youtube: ${q(v.youtube)}, video: ${q(v.video)}, miniature: ${q(v.miniature)},\n` +
      `      description: ${q(v.description)} }`;
    return inserer(src, vids, memePlaylist[memePlaylist.length - 1], txt);
  }

  function retirerVideo(src, id) {
    const vids = tableau(src, 'videos');
    const e = vids.entrees.find(x => x.id === id);
    if (!e) throw new Error('Vidéo introuvable : ' + id);
    let debut = e.debut, fin = e.fin + 1;
    const suite = /^\s*,/.exec(src.slice(fin));
    if (suite) fin += suite[0].length;                              // retirer la virgule qui suit
    else { const avant = /,\s*$/.exec(src.slice(0, debut)); if (avant) debut -= avant[0].length; }   // ou celle d'avant
    // retirer aussi les espaces/retour à la ligne laissés devant
    const blanc = /\n[ \t]*$/.exec(src.slice(0, debut));
    if (blanc && suite) debut -= blanc[0].length - 0;
    return src.slice(0, debut) + src.slice(fin);
  }

  function augmenterVersionSW(src) {
    let nouvelle = null;
    const res = src.replace(/(const VERSION = ')ya-v(\d+)(';)/, (m, a, n, b) => { nouvelle = 'ya-v' + (+n + 1); return a + nouvelle + b; });
    if (!nouvelle) throw new Error('Numéro de version introuvable dans sw.js');
    return { source: res, version: nouvelle };
  }

  /* ------------------------------------------------------------------ */
  /*  Outils                                                              */
  /* ------------------------------------------------------------------ */
  function slug(t) {
    return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'video';
  }
  function idUnique(base, existants) {
    let id = base, n = 2;
    while (existants.has(id)) id = base + '-' + n++;
    return id;
  }
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  function idYoutube(lien) {
    const m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/.exec(lien) || /^([A-Za-z0-9_-]{11})$/.exec(lien.trim());
    return m ? m[1] : '';
  }

  /** Dessine l'image de la vidéo au moment t (secondes) sur le canevas. */
  function dessinerMoment(t) {
    const v = $('apercuVideo'), c = $('miniature'), ctx = c.getContext('2d');
    return new Promise(res => {
      const fini = () => {
        v.removeEventListener('seeked', fini);
        const r = Math.min(c.width / v.videoWidth, c.height / v.videoHeight);
        const w = v.videoWidth * r, h = v.videoHeight * r;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(v, (c.width - w) / 2, (c.height - h) / 2, w, h);
        res();
      };
      v.addEventListener('seeked', fini);
      v.currentTime = Math.max(0, Math.min(t, (v.duration || 1) - 0.1));
    });
  }
  function dessinerImage(img) {
    const c = $('miniature'), ctx = c.getContext('2d');
    const r = Math.max(c.width / img.width, c.height / img.height);
    const w = img.width * r, h = img.height * r;
    ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  }
  const miniatureJPEG = () => new Promise(r => $('miniature').toBlob(r, 'image/jpeg', 0.85));

  function creerJournal(el) {
    el.innerHTML = ''; el.hidden = false;
    return (texte, classe) => { const li = document.createElement('li'); li.textContent = texte; if (classe) li.className = classe; el.appendChild(li); li.scrollIntoView({ block: 'nearest' }); };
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
    $('login').textContent = moi.login;
    $('avatar').src = moi.avatar_url;
    $('compte').hidden = false;
    $('ecranConnexion').hidden = true;
    $('ecranAdmin').hidden = false;
    await chargerDonnees();
  }

  function deconnecter() {
    localStorage.removeItem(CLE_JETON); sessionStorage.removeItem(CLE_JETON);
    etat.jeton = ''; location.reload();
  }

  async function chargerDonnees() {
    const ref = await gh(depot(`/git/ref/heads/${DEPOT.branche}`));
    etat.donnees = evaluerDonnees(await lireTexte(FICHIER_DONNEES, ref.object.sha));
    remplirPlaylists();
    afficherListe();
  }

  function remplirPlaylists() {
    const A = etat.donnees, sel = $('playlist'), choix = sel.value;
    sel.innerHTML = A.playlists.map(p => `<option value="${p.id}">${echap(p.titre)} (${A.videos.filter(v => v.playlist === p.id).length})</option>`).join('') +
      '<option value="">— Vidéo hors playlist —</option><option value="__nouvelle__">＋ Nouvelle playlist…</option>';
    if (choix) sel.value = choix;
    $('plCategorie').innerHTML = A.categories.map(c => `<option value="${c.id}">${echap(c.titre)}</option>`).join('');
    $('nouvellePlaylist').hidden = sel.value !== '__nouvelle__';
  }
  const echap = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ------------------------------------------------------------------ */
  /*  Ajouter une vidéo                                                   */
  /* ------------------------------------------------------------------ */
  function choisirFichier(f) {
    if (!f) return;
    if (!/\.mp4$/i.test(f.name) && f.type !== 'video/mp4') { alert('Choisissez un fichier MP4.'); return; }
    if (f.size > TAILLE_MAX) { alert('Vidéo trop lourde (' + Mo(f.size) + '). GitHub accepte au maximum 95 Mo par fichier : réduisez la qualité ou publiez-la sur YouTube.'); return; }
    etat.video = f; etat.miniatureImage = null;
    $('depot').classList.add('pret');
    $('depotTexte').textContent = '✓ ' + f.name + ' — ' + Mo(f.size);
    const v = $('apercuVideo');
    v.src = URL.createObjectURL(f); v.hidden = false; v.muted = true;
    v.onloadedmetadata = () => {
      etat.dureeSec = v.duration;
      $('duree').value = mmss(v.duration);
      if (!$('titre').value) $('titre').value = f.name.replace(/\.mp4$/i, '').replace(/[_-]+/g, ' ');
      dessinerMoment(v.duration * $('momentMiniature').value / 100);
    };
  }

  async function soumettre(e) {
    e.preventDefault();
    const A = etat.donnees, source = document.querySelector('input[name=source]:checked').value;
    const titre = $('titre').value.trim();
    if (!titre) return alert('Donnez un titre à la vidéo.');
    if (source === 'fichier' && !etat.video) return alert('Choisissez le fichier vidéo.');
    const yt = source === 'youtube' ? idYoutube($('lienYoutube').value) : '';
    if (source === 'youtube' && !yt) return alert('Lien YouTube non reconnu.');

    let playlist = $('playlist').value, nouvelle = null, categorie;
    if (playlist === '__nouvelle__') {
      const t = $('plTitre').value.trim();
      if (!t) return alert('Donnez un titre à la nouvelle playlist.');
      playlist = idUnique(slug(t), new Set(A.playlists.map(p => p.id)));
      categorie = $('plCategorie').value;
      nouvelle = { id: playlist, titre: t, categorie, description: $('plDescription').value.trim() };
    } else {
      const p = A.playlists.find(x => x.id === playlist);
      categorie = p ? p.categorie : (A.categories[0] || {}).id;
    }

    const id = idUnique(slug(titre), new Set(A.videos.map(v => v.id)));
    // Même dossier que les autres vidéos de la playlist (ex. videos/rdm/), sinon videos/<playlist>/
    const voisine = A.videos.find(x => x.playlist === playlist && /^videos\/.+\//.test(x.video || ''));
    const dossier = voisine ? voisine.video.slice(0, voisine.video.lastIndexOf('/') + 1) : 'videos/' + (playlist || 'divers') + '/';
    const v = {
      id, titre, categorie, playlist, niveau: $('niveau').value, duree: $('duree').value.trim(),
      youtube: yt, video: source === 'fichier' ? dossier + id + '.mp4' : '',
      miniature: source === 'fichier' ? dossier + id + '.jpg' : '',
      description: $('description').value.trim()
    };

    const ok = confirm(`Publier « ${titre} » ${playlist ? 'dans la playlist ' + (nouvelle ? nouvelle.titre : A.playlists.find(p => p.id === playlist).titre) : 'hors playlist'} ?\n\nLa vidéo sera visible sur le site et dans l'application d'ici quelques minutes.`);
    if (!ok) return;

    const bouton = $('publier'), journal = creerJournal($('journal'));
    bouton.disabled = true;
    try {
      journal('Lecture de la version actuelle du site…');
      const ref = await gh(depot(`/git/ref/heads/${DEPOT.branche}`));
      const [srcDonnees, srcSW] = await Promise.all([lireTexte(FICHIER_DONNEES, ref.object.sha), lireTexte(FICHIER_SW, ref.object.sha)]);
      const nouvellesDonnees = ajouterVideo(srcDonnees, v, nouvelle);
      const verif = evaluerDonnees(nouvellesDonnees);              // le fichier reste valide ?
      if (!verif.videos.some(x => x.id === id)) throw new Error("L'ajout dans le fichier de données a échoué");
      const sw = augmenterVersionSW(srcSW);

      const fichiers = [];
      if (source === 'fichier') {
        journal('Préparation de la vidéo et de la miniature…');
        fichiers.push({ chemin: v.video, base64: await blobVersBase64(etat.video), taille: etat.video.size });
        const jpg = await miniatureJPEG();
        fichiers.push({ chemin: v.miniature, base64: await blobVersBase64(jpg), taille: jpg.size });
      }
      fichiers.push({ chemin: FICHIER_DONNEES, base64: texteVersBase64(nouvellesDonnees) });
      fichiers.push({ chemin: FICHIER_SW, base64: texteVersBase64(sw.source) });

      const sha = await publier(fichiers, `Ajouter la vidéo « ${titre} »`, journal);
      journal(`✓ Publié (${sha.slice(0, 7)}, cache ${sw.version}). Le site sera à jour dans 1 à 3 minutes.`, 'ok');
      etat.donnees = verif;
      remplirPlaylists(); afficherListe();
      $('formVideo').reset(); etat.video = null;
      $('apercuVideo').hidden = true; $('depot').classList.remove('pret');
      $('depotTexte').textContent = 'Glissez la vidéo ici ou choisissez un fichier (MP4, 95 Mo maximum)';
      $('nouvellePlaylist').hidden = true;
    } catch (err) {
      journal('✗ ' + messageErreur(err), 'ko');
    } finally {
      bouton.disabled = false;
    }
  }

  function messageErreur(err) {
    if (err.status === 401) return 'Jeton refusé ou expiré : déconnectez-vous et créez un nouveau jeton.';
    if (err.status === 403) return "Accès refusé : le jeton n'a pas la permission Contents « Read and write ».";
    if (err.status === 422 && /fast forward/i.test(err.message)) return "Le site a été modifié pendant l'envoi. Rechargez la page et recommencez.";
    if (err.status === 413) return 'Fichier trop lourd pour GitHub (maximum 100 Mo).';
    return err.message || String(err);
  }

  /* ------------------------------------------------------------------ */
  /*  Liste et suppression                                                */
  /* ------------------------------------------------------------------ */
  function afficherListe() {
    const A = etat.donnees;
    const groupes = A.playlists.map(p => ({ titre: p.titre, videos: A.videos.filter(v => v.playlist === p.id) }))
      .concat([{ titre: 'Hors playlist', videos: A.videos.filter(v => !v.playlist || !A.playlists.some(p => p.id === v.playlist)) }]);
    $('liste').innerHTML = groupes.filter(g => g.videos.length).map(g =>
      `<h3 class="pl">${echap(g.titre)} · ${g.videos.length}</h3>` +
      g.videos.map(v => `<div class="video">
        ${v.miniature ? `<img src="${echap(v.miniature)}" alt="" loading="lazy">` : '<span class="vide"></span>'}
        <div><b>${echap(v.titre)}</b><small>${echap(v.niveau || '')}${v.duree ? ' · ' + echap(v.duree) : ''}${v.video ? '' : v.youtube ? ' · YouTube' : ' · bientôt disponible'}</small></div>
        <button type="button" class="btn btn-danger" data-supprimer="${echap(v.id)}">Supprimer</button>
      </div>`).join('')).join('');
  }

  async function supprimer(id) {
    const v = etat.donnees.videos.find(x => x.id === id);
    if (!v || !confirm(`Supprimer définitivement « ${v.titre} » du site ?${v.video ? '\n\nLe fichier vidéo et sa miniature seront aussi effacés.' : ''}`)) return;
    const journal = creerJournal($('journalListe'));
    document.querySelectorAll('[data-supprimer]').forEach(b => b.disabled = true);
    try {
      const ref = await gh(depot(`/git/ref/heads/${DEPOT.branche}`));
      const [srcDonnees, srcSW] = await Promise.all([lireTexte(FICHIER_DONNEES, ref.object.sha), lireTexte(FICHIER_SW, ref.object.sha)]);
      const nouvelles = retirerVideo(srcDonnees, id);
      const verif = evaluerDonnees(nouvelles);
      if (verif.videos.some(x => x.id === id)) throw new Error('La suppression a échoué');
      const sw = augmenterVersionSW(srcSW);
      // N'effacer les fichiers que s'ils sont dans videos/ et qu'aucune autre vidéo ne les utilise
      const fichiers = [v.video, v.miniature].filter(f => f && f.startsWith('videos/') && !verif.videos.some(x => x.video === f || x.miniature === f))
        .map(chemin => ({ chemin, supprimer: true }));
      fichiers.push({ chemin: FICHIER_DONNEES, base64: texteVersBase64(nouvelles) });
      fichiers.push({ chemin: FICHIER_SW, base64: texteVersBase64(sw.source) });
      await publier(fichiers, `Supprimer la vidéo « ${v.titre} »`, journal);
      journal('✓ Vidéo supprimée. Le site sera à jour dans 1 à 3 minutes.', 'ok');
      etat.donnees = verif; remplirPlaylists(); afficherListe();
    } catch (err) {
      journal('✗ ' + messageErreur(err), 'ko');
      document.querySelectorAll('[data-supprimer]').forEach(b => b.disabled = false);
    }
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
    $('deconnexion').addEventListener('click', deconnecter);

    document.querySelectorAll('.onglet').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.onglet').forEach(x => x.classList.toggle('actif', x === b));
      document.querySelectorAll('[data-panneau]').forEach(p => p.hidden = p.dataset.panneau !== b.dataset.onglet);
    }));

    $('playlist').addEventListener('change', () => { $('nouvellePlaylist').hidden = $('playlist').value !== '__nouvelle__'; });
    document.querySelectorAll('input[name=source]').forEach(r => r.addEventListener('change', () => {
      const yt = document.querySelector('input[name=source]:checked').value === 'youtube';
      $('blocFichier').hidden = yt; $('blocYoutube').hidden = !yt; $('blocMiniature').hidden = yt;
    }));

    $('fichierVideo').addEventListener('change', e => choisirFichier(e.target.files[0]));
    const depotZone = $('depot');
    ['dragenter', 'dragover'].forEach(t => depotZone.addEventListener(t, e => { e.preventDefault(); depotZone.classList.add('survol'); }));
    ['dragleave', 'drop'].forEach(t => depotZone.addEventListener(t, () => depotZone.classList.remove('survol')));
    depotZone.addEventListener('drop', e => { e.preventDefault(); choisirFichier(e.dataTransfer.files[0]); });

    $('momentMiniature').addEventListener('input', e => {
      if (!etat.video || etat.miniatureImage) return;
      dessinerMoment(etat.dureeSec * e.target.value / 100);
    });
    $('fichierMiniature').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => { etat.miniatureImage = img; dessinerImage(img); };
      img.src = URL.createObjectURL(f);
    });

    $('formVideo').addEventListener('submit', soumettre);
    $('liste').addEventListener('click', e => { const b = e.target.closest('[data-supprimer]'); if (b) supprimer(b.dataset.supprimer); });

    const memorise = localStorage.getItem(CLE_JETON) || sessionStorage.getItem(CLE_JETON);
    if (memorise) connecter(memorise, !!localStorage.getItem(CLE_JETON)).catch(() => { deconnecter(); });
  }

  // Fonctions exposées pour les tests (aucun accès au jeton)
  window.YAAdmin = { ajouterVideo, retirerVideo, augmenterVersionSW, evaluerDonnees, tableau, slug, idYoutube };
  demarrer();
})();
