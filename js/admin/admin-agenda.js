window.YAAdminAgenda = function (O) {
  'use strict';
  const { $, etat, echap, SECTIONS, SITE, publie, prevu, estModifie, editer, fenetreSortie, heureProposee, lireDate, pourChamp, dateHeure, toutes, ouvrirFenetre, fermerFenetre, actionPage, toast, messageErreur, afficher } = O;
  const { ico, badge, btnIco, vide, tableau, graphe } = window.YAAdminUI;
  const TYPES = { videos: ['Vidéo', 'video', 'Vidéos'], playlists: ['Formation', 'cours', 'Formations'], reels: ['Reel', 'reel', 'Reels'], documents: ['Fiche PDF', 'pdf', 'Fiches PDF'], notes: ['Note', 'quiz', 'Notes'], annonces: ['Notification', 'cloche', 'Notifications'] };
  const CONTENUS = ['videos', 'playlists', 'reels', 'documents', 'notes'];
  const LIENS = [['', '— rien —'], ['#accueil', 'l’accueil'], ['#playlists', 'les formations'], ['#reels', 'les reels'], ['#classement', 'le classement'], ['autre', 'une autre adresse (https://…)']];
  const cleJour = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const heure = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const jourLong = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const nomMois = d => new Date(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const maj1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  let mois = null, filtre = '', evenements = [], prevues = [];

  async function charger() {
    const [v, p, d, n, a, ap] = await Promise.all([toutes('videos', 'id,cree_le,publie_le', 'id'), toutes('playlists', 'id,cree_le,publie_le', 'id'), toutes('documents', 'id,publie_le', 'id'), toutes('notes', 'id,publie_le', 'id'), toutes('annonces', 'id,titre,genre,cree_le', 'id'), toutes('annonces_programmees', '*', 'envoyer_le', true)]);
    const dates = { videos: v, playlists: p, documents: d, notes: n }, l = [];
    CONTENUS.forEach(sec => {
      const quand = new Map((dates[sec] || []).map(x => [x.id, x.publie_le || x.cree_le]));
      (etat.A[sec] || []).forEach((x, i) => {
        if (prevu(x)) return l.push({ sec, i, titre: x.titre, quand: x.publier_le, prevu: true, attente: estModifie(SECTIONS[sec], x) });
        if (!publie(x)) return;
        const q = sec === 'reels' ? x.date && x.date + 'T12:00' : quand.get(x.id);
        if (q) l.push({ sec, i, titre: x.titre, quand: q, jour: sec === 'reels' });
      });
    });
    a.filter(x => !x.genre || x.genre === 'annonce' || x.genre === 'nouveaute').forEach(x => l.push({ sec: 'annonces', titre: x.titre, quand: x.cree_le }));
    prevues = ap;
    ap.forEach(x => l.push({ sec: 'annonces', id: x.id, titre: x.titre, quand: x.envoyer_le, prevu: true }));
    evenements = l.sort((x, y) => Date.parse(x.quand) - Date.parse(y.quand) || (y.sec === 'playlists') - (x.sec === 'playlists'));
  }

  function ouvrir(e) {
    if (e.sec === 'annonces') return e.prevu ? fenetreAnnonce(prevues.find(x => x.id === e.id)) : (location.hash = 'messages/annonces');
    if (e.prevu) fenetreSortie(e.sec, e.i); else editer(e.sec, e.i);
  }
  const puce = (e, k) => `<button type="button" class="sortie${e.prevu ? ' sortie--prevue' : ''}" data-sortie="${k}" title="${echap(TYPES[e.sec][0] + ' : ' + e.titre)}">${ico(TYPES[e.sec][1])}<span>${e.prevu ? `<b>${heure(e.quand)}</b> ` : ''}${echap(e.titre)}</span><span class="lecteur"> ${TYPES[e.sec][0]}, ${e.prevu ? 'prévu' : 'en ligne'}</span></button>`;
  const lierPuces = z => z.querySelectorAll('[data-sortie]').forEach(b => { b.onclick = () => { const e = evenements[+b.dataset.sortie]; fermerFenetre(); ouvrir(e); }; });

  function fenetreJour(jour, l) {
    ouvrirFenetre(maj1(jourLong(jour + 'T12:00')), `<div class="jour-liste">${l.map(([e, k]) => puce(e, k)).join('')}</div>`);
    lierPuces($('fenetreCorps'));
  }
  function fenetreAjout(jour) {
    const quand = heureProposee(jour && jour + 'T12:00'), brouillons = CONTENUS.map(sec => [sec, (etat.A[sec] || []).map((x, i) => [x, i]).filter(([x]) => !publie(x) && !prevu(x))]).filter(x => x[1].length);
    const choix = `<div class="choix-sortie">${[['videos', 'Nouvelle vidéo'], ['reels', 'Nouveau reel'], ['playlists', 'Nouvelle formation'], ['annonces', 'Notification']].map(([s, t]) => `<button type="button" class="btn" data-creer="${s}">${ico(TYPES[s][1])}${t}</button>`).join('')}</div>`;
    const liste = brouillons.length ? `<div class="champ"><label for="brouillonChoix">Ou un brouillon déjà prêt</label><select id="brouillonChoix"><option value="">— Choisir —</option>${brouillons.map(([s, l]) => `<optgroup label="${TYPES[s][2]}">${l.map(([x, i]) => `<option value="${s}/${i}">${echap(x.titre)}</option>`).join('')}</optgroup>`).join('')}</select></div>` : '';
    ouvrirFenetre(jour ? 'Programmer pour le ' + jourLong(jour + 'T12:00') : 'Programmer une sortie', choix + liste);
    $('fenetreCorps').querySelectorAll('[data-creer]').forEach(b => { b.onclick = () => { const s = b.dataset.creer; fermerFenetre(); if (s === 'annonces') fenetreAnnonce(null, quand); else editer(s, null, null, quand); }; });
    const s = $('brouillonChoix'); if (s) s.onchange = () => { if (!s.value) return; const [sec, i] = s.value.split('/'); fermerFenetre(); fenetreSortie(sec, +i, quand); };
    $('fenetreCorps').querySelector('button').focus();
  }

  function fenetreAnnonce(a, quand) {
    const lien = a && a.lien || '', connu = LIENS.some(x => x[0] === lien);
    ouvrirFenetre(a ? 'Notification programmée' : 'Programmer une notification', `<div class="pile formulaire">
      <label>Titre <input name="titre" maxlength="120" value="${echap(a ? a.titre : '')}"></label>
      <label>Message (facultatif) <textarea name="texte" maxlength="1000" rows="3">${echap(a && a.texte || '')}</textarea></label>
      <label>Date et heure <input type="datetime-local" name="quand" step="300" value="${pourChamp(a ? a.envoyer_le : quand || heureProposee())}"></label>
      <label>En touchant la notification, ouvrir <select name="lien">${LIENS.map(([v, t]) => `<option value="${v}"${v === (connu ? lien : 'autre') ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <input name="autre" type="url" placeholder="https://…" aria-label="Adresse à ouvrir" value="${connu ? '' : echap(lien)}"${connu ? ' hidden' : ''}>
      <label>Garder en haut de l’accueil <select name="epingle">${[[0, 'non'], [1, '1 jour'], [3, '3 jours'], [7, '7 jours'], [30, '30 jours']].map(([v, t]) => `<option value="${v}"${v === (a ? a.epingle_jours : 0) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      ${a ? `<div><button type="button" class="btn btn-danger" id="annulerAnnonce">${ico('poubelle')}Annuler cet envoi</button></div>` : ''}</div>`, async f => {
      const c = f.elements, titre = c.titre.value.trim(), l = c.lien.value === 'autre' ? c.autre.value.trim() : c.lien.value;
      if (!titre) throw new Error('Écrivez un titre.');
      if (c.lien.value === 'autre' && !/^https:\/\/\S+$/.test(l)) throw new Error('L’adresse doit commencer par https://');
      const ligne = { titre, texte: c.texte.value.trim() || null, lien: l || null, epingle_jours: +c.epingle.value, envoyer_le: lireDate(c.quand) };
      const r = await (a ? etat.sb.from('annonces_programmees').update(ligne).eq('id', a.id) : etat.sb.from('annonces_programmees').insert(ligne));
      if (r.error) throw r.error;
      toast('Notification prévue pour le ' + dateHeure(ligne.envoyer_le) + '.', 5000); afficher();
    }, a ? 'Enregistrer' : 'Programmer');
    const f = $('fenetre').elements; f.lien.onchange = () => { f.autre.hidden = f.lien.value !== 'autre'; };
    if (a) $('annulerAnnonce').onclick = async () => {
      if (!confirm('Annuler l’envoi de cette notification ?')) return;
      const r = await etat.sb.from('annonces_programmees').delete().eq('id', a.id);
      if (r.error) { $('fenetreErreur').textContent = messageErreur(r.error); return; }
      fermerFenetre(); toast('Envoi annulé.'); afficher();
    };
  }
  async function annoncesPrevues(z) {
    try { prevues = await toutes('annonces_programmees', '*', 'envoyer_le', true); } catch (e) { z.innerHTML = `<p class="erreur" role="alert">${echap(messageErreur(e))}</p>`; return; }
    if (!prevues.length || !z.isConnected) return;
    z.className = 'zone-prevues';
    tableau(z, { id: 'annonces-prevues', lignes: prevues, parPage: 10, nom: 'envoi prévu', noms: 'envois prévus',
      colonnes: [{ titre: 'Notification prévue', cellule: a => `<b>${echap(a.titre)}</b>${a.texte ? `<div class="texte-coupe">${echap(a.texte)}</div>` : ''}`, classe: 'col-large' }, { titre: 'Envoi', cellule: a => badge(dateHeure(a.envoyer_le), 'info') }],
      actions: a => btnIco('crayon', 'Modifier l’envoi', `data-prevue="${a.id}"`), apres: c => c.querySelectorAll('[data-prevue]').forEach(b => { b.onclick = () => fenetreAnnonce(prevues.find(x => String(x.id) === b.dataset.prevue)); }) });
  }

  async function calendrier(c) {
    await charger(); if (!c.isConnected) return;
    if (!mois) { mois = new Date(); mois.setDate(1); mois.setHours(12, 0, 0, 0); }
    actionPage(`<button type="button" class="btn btn-principal" id="programmer">${ico('plus')}Programmer une sortie</button>`);
    $('programmer').onclick = () => fenetreAjout('');
    const peindre = () => {
      const an = mois.getFullYear(), m = mois.getMonth(), debut = new Date(an, m, 1, 12), decale = (debut.getDay() + 6) % 7, jours = new Date(an, m + 1, 0).getDate(), cases = Math.ceil((decale + jours) / 7) * 7, auj = cleJour(Date.now());
      const parJour = {}; evenements.forEach((e, k) => { if (!filtre || e.sec === filtre) (parJour[cleJour(e.quand)] = parJour[cleJour(e.quand)] || []).push([e, k]); });
      const prefixe = cleJour(debut).slice(0, 8), duMois = Object.keys(parJour).filter(j => j.startsWith(prefixe)).flatMap(j => parJour[j]), nPrevus = duMois.filter(([e]) => e.prevu).length, attente = evenements.filter(e => e.attente).length;
      const suite = evenements.map((e, k) => [e, k]).filter(([e]) => e.prevu && Date.parse(e.quand) > Date.now()).slice(0, 8);
      c.innerHTML = `${attente ? `<p class="avis-modifs">${ico('envoyer')}${attente > 1 ? attente + ' sorties ne sont pas encore enregistrées' : 'Une sortie n’est pas encore enregistrée'} : appuyez sur « Publier ».</p>` : ''}
        <section class="carte agenda"><div class="agenda-tete"><div class="agenda-nav">${btnIco('gauche', 'Mois précédent', 'data-mois="-1"')}<h2 aria-live="polite">${maj1(nomMois(mois))}</h2>${btnIco('droite', 'Mois suivant', 'data-mois="1"')}<button type="button" class="btn btn-petit" data-mois="0">Aujourd’hui</button></div>
          <span class="agenda-total">${duMois.length - nPrevus} en ligne · ${nPrevus} à venir</span>
          <select id="agendaFiltre" aria-label="Type de contenu"><option value="">Tous les contenus</option>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}"${filtre === k ? ' selected' : ''}>${t[2]}</option>`).join('')}</select></div>
          <div class="agenda-jours" aria-hidden="true">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(j => `<span>${j}</span>`).join('')}</div>
          <ol class="agenda-grille">${Array.from({ length: cases }, (_, i) => {
            const d = new Date(an, m, 1 - decale + i, 12), j = cleJour(d), dehors = d.getMonth() !== m, l = dehors ? [] : parJour[j] || [], garde = l.length > 3 ? 2 : 3;
            return `<li class="jour${dehors ? ' jour--dehors' : ''}${j === auj ? ' jour--auj' : ''}${l.length ? '' : ' jour--vide'}"><div class="jour-tete"><time datetime="${j}"><span class="jour-nom">${maj1(d.toLocaleDateString('fr-FR', { weekday: 'long' }))} </span>${d.getDate()}</time>${!dehors && j >= auj ? btnIco('plus', 'Programmer le ' + jourLong(d), `data-ajout="${j}"`) : ''}</div>${l.slice(0, garde).map(([e, k]) => puce(e, k)).join('')}${l.length > garde ? `<button type="button" class="sortie sortie--plus" data-jour="${j}">+ ${l.length - garde} autres</button>` : ''}</li>`;
          }).join('')}</ol>${duMois.length ? '' : `<p class="agenda-rien">Aucune sortie ce mois-ci.</p>`}</section>
        <section class="carte"><h2>${ico('horloge')}Prochaines sorties</h2>${suite.length ? `<ul class="taches">${suite.map(([e, k]) => `<li><button type="button" data-sortie="${k}">${ico(TYPES[e.sec][1])}<span>${echap(e.titre)}</span>${badge(dateHeure(e.quand), 'info')}</button></li>`).join('')}</ul>` : vide('calendrier', 'Aucune sortie programmée.')}</section>`;
      c.querySelectorAll('[data-mois]').forEach(b => { b.onclick = () => { const s = b.dataset.mois; mois = s === '0' ? new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12) : new Date(an, m + +s, 1, 12); peindre(); const n = c.querySelector(`[data-mois="${s}"]`); if (n) n.focus(); }; });
      c.querySelector('#agendaFiltre').onchange = e => { filtre = e.target.value; peindre(); c.querySelector('#agendaFiltre').focus(); };
      c.querySelectorAll('[data-ajout]').forEach(b => { b.onclick = () => fenetreAjout(b.dataset.ajout); });
      c.querySelectorAll('[data-jour]').forEach(b => { b.onclick = () => fenetreJour(b.dataset.jour, parJour[b.dataset.jour]); });
      lierPuces(c);
    };
    peindre();
  }

  const PREMIER = '2026-12-01';
  let moisBilan = '';
  async function bilan(c) {
    const auj = new Date(), liste = [];
    for (let d = new Date(auj.getFullYear(), auj.getMonth(), 1, 12); cleJour(d) >= PREMIER; d = new Date(d.getFullYear(), d.getMonth() - 1, 1, 12)) liste.push(cleJour(d));
    if (!liste.includes(moisBilan)) moisBilan = auj.getDate() <= 7 && liste[1] || liste[0];
    actionPage(`<select id="bilanMois" aria-label="Mois du bilan">${liste.map(x => `<option value="${x}"${x === moisBilan ? ' selected' : ''}>${maj1(nomMois(x + 'T12:00'))}</option>`).join('')}</select><button type="button" class="btn btn-principal" id="bilanPdf" disabled>${ico('telecharger')}Enregistrer en PDF</button>`);
    $('bilanMois').onchange = e => { moisBilan = e.target.value; bilan(c).catch(x => O.panne(c, x)); };
    const r = await etat.sb.rpc('bilan_mois', { p_mois: moisBilan }); if (r.error) throw r.error;
    const B = r.data; if (!B) throw new Error('Bilan indisponible.');
    if (!c.isConnected || B.debut !== moisBilan) return;
    const M = B.mois, P = B.debut > PREMIER ? B.precedent : null, nomP = P ? nomMois(new Date(new Date(B.debut + 'T12:00').setMonth(new Date(B.debut + 'T12:00').getMonth() - 1))).replace(/ \d+$/, '') : '';
    const nombre = n => Number(n || 0).toLocaleString('fr-FR'), taux = x => x && x.reponses ? Math.round(x.justes / x.reponses * 100) : null;
    const ecart = (a, b, u) => !P || a == null || b == null ? '' : a === b ? `comme en ${nomP}` : `${a > b ? '+' : '−'}${nombre(Math.abs(a - b))}${u || ''} par rapport à ${nomP}`;
    const tuile = (n, t, e) => `<div class="bilan-tuile"><b>${n}</b><span>${t}</span>${e ? `<small>${e}</small>` : ''}</div>`;
    const reussite = taux(M), sorties = B.sorties.formations + B.sorties.videos + B.sorties.reels, fin = B.en_cours ? new Date() : new Date(B.fin + 'T12:00');
    const suivi = B.suivi_depuis && B.suivi_depuis > B.debut && B.suivi_depuis <= B.fin ? ` (depuis le ${new Date(B.suivi_depuis + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })})` : '';
    const table = (titre, cols, l, rien) => `<section><h3>${titre}</h3>${l.length ? `<table><thead><tr>${cols.map((x, i) => `<th scope="col"${i ? ' class="num"' : ''}>${x}</th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr>${x.map((y, i) => `<td${i ? ' class="num"' : ''}>${y}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p>${rien}</p>`}</section>`;
    const pl = (n, un, des) => nombre(n) + ' ' + (n > 1 ? des : un), F = etat.A.config.formateur || {};
    c.innerHTML = `<article class="bilan" id="bilan"><header><img src="assets/branding/logo-horizontal-fond-clair.svg" alt="Yousfi Academy" width="175" height="60"><div><h2>Bilan de ${nomMois(B.debut + 'T12:00')}</h2><p>Du ${new Date(B.debut + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }).replace(/^1 /, '1er ')} au ${fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}${B.en_cours ? ' (mois en cours)' : ''}</p></div></header>
      <div class="bilan-tuiles">${tuile(nombre(M.inscrits), 'Nouvelles inscriptions', ecart(M.inscrits, P && P.inscrits))}${tuile(nombre(M.comptes), 'Étudiants inscrits au total')}${tuile(nombre(M.actifs), 'Étudiants actifs' + suivi, B.suivi_depuis && B.suivi_depuis.slice(0, 7) < B.debut.slice(0, 7) && Date.parse(B.debut) - Date.parse(B.suivi_depuis) >= 28 * 864e5 ? ecart(M.actifs, P && P.actifs) : '')}${tuile(nombre(M.lecons), 'Leçons terminées', ecart(M.lecons, P && P.lecons))}
        ${tuile(nombre(M.reponses), 'Réponses aux quiz', ecart(M.reponses, P && P.reponses))}${tuile(reussite == null ? '—' : reussite + ' %', 'Bonnes réponses', ecart(reussite, P && taux(P), ' points'))}${tuile(nombre(M.certificats), 'Certificats délivrés', ecart(M.certificats, P && P.certificats))}${tuile(nombre(sorties), 'Nouveaux contenus', sorties ? [B.sorties.formations && pl(B.sorties.formations, 'formation', 'formations'), B.sorties.videos && pl(B.sorties.videos, 'vidéo', 'vidéos'), B.sorties.reels && pl(B.sorties.reels, 'reel', 'reels')].filter(Boolean).join(', ') : '')}</div>
      <div class="bilan-graphes">${graphe('Étudiants actifs par jour', B.actifs_jour, 'actif(s)')}${graphe('Inscriptions par jour', B.inscriptions_jour, 'inscription(s)', 'or')}</div>
      ${table('Les vidéos les plus suivies', ['Vidéo', 'Terminée par'], B.videos.map(v => [`${echap(v.titre)}${v.formation ? `<small>${echap(v.formation)}</small>` : ''}`, pl(v.n, 'étudiant', 'étudiants')]), 'Aucune vidéo terminée ce mois-ci.')}
      ${table('Progression par formation', ['Formation', 'Étudiants', 'Leçons terminées', 'Formation finie par'], B.formations.map(f => [echap(f.titre), nombre(f.apprenants), nombre(f.lecons), nombre(f.finies)]), 'Aucune leçon terminée ce mois-ci.')}
      ${table('Certificats délivrés', ['Formation', 'Certificats'], B.certificats.map(x => [echap(x.titre), nombre(x.n)]), 'Aucun certificat délivré ce mois-ci.')}
      <footer><span>${[F.nom, F.email].filter(Boolean).map(echap).join(' · ')}</span><span>${echap(SITE.replace('https://', '') + 'academy.html')}</span><span>Établi le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span></footer></article>`;
    const b = $('bilanPdf'); if (!b) return;
    b.disabled = false;
    b.onclick = () => { const t = document.title; document.title = 'Bilan Yousfi Academy - ' + nomMois(B.debut + 'T12:00'); window.addEventListener('afterprint', () => { document.title = t; }, { once: true }); window.print(); };
  }

  return { calendrier, bilan, fenetreAnnonce, annoncesPrevues };
};
