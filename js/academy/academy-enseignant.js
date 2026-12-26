(function () {
  window.YA_PLUGINS = window.YA_PLUGINS || [];
  window.YA_PLUGINS.push(function (Y) {
    const { t, T, esc, ico, lang, store, A } = Y;
    const NIVEAUX = ['Débutant', 'Intermédiaire', 'Avancé'], BROUILLON = 'ya-lecon-brouillon', LETTRES = 'ABCDEF';
    const STATUTS = { attente: ['En attente de validation', 'clock'], a_corriger: ['À corriger', 'edit'], publiee: ['En ligne', 'checkc'], refusee: ['Refusée', 'x'] };
    const ERREURS = { YA101: 'Votre demande est déjà enregistrée.', YA102: 'Confirmez vos droits sur la vidéo et les documents.', YA103: 'Cette vidéo est déjà dans l’Académie ou déjà proposée.', YA104: 'Choisissez un thème ou une formation.', YA105: 'Le PDF n’est pas arrivé. Ajoutez-le de nouveau.', YA106: 'Vous avez atteint la limite de 10 propositions en attente.', 42501: 'Action non autorisée. Rechargez la page.' };
    const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()] || 'fr-FR';
    const jour = d => new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric' });
    const utilisateur = () => Y.compte && Y.compte.utilisateur && Y.compte.utilisateur();
    const idYoutube = l => { const m = /(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(l || '') || /^([A-Za-z0-9_-]{11})$/.exec((l || '').trim()); return m ? m[1] : ''; };
    const message = e => t(ERREURS[e && e.code] || 'Impossible pour le moment. Réessayez.');
    const rpc = async (nom, args) => { const { data, error } = await (await Y.compte.client()).rpc(nom, args); if (error) throw error; return data; };
    const effacer = async chemin => { if (chemin) try { await (await Y.compte.client()).storage.from('propositions').remove([chemin]); } catch (e) {} };

    let publics = null;
    const enseignants = () => publics || (publics = rpc('enseignants_publics').then(l => l || []).catch(() => { publics = null; return []; }));

    async function lire() {
      const sb = await Y.compte.client(), moi = utilisateur().id;
      const [e, p, l] = await Promise.all([
        sb.from('enseignants').select('*').eq('user_id', moi).maybeSingle(),
        sb.from('propositions_lecons').select('*').eq('auteur_id', moi).order('envoyee_le', { ascending: false }).limit(100),
        enseignants()
      ]);
      if (e.error) throw e.error; if (p.error) throw p.error;
      const miennes = A.videos.filter(v => v.enseignant === moi).map(v => v.id);
      let questions = [];
      if (miennes.length && e.data && e.data.statut === 'actif') { const r = await sb.from('questions').select('*').in('video_id', miennes).is('reponse', null).neq('user_id', moi).order('cree_le').limit(50); questions = r.data || []; }
      return { compte: e.data, lecons: p.data || [], equipe: l, questions, sb };
    }

    const liste = equipe => equipe.length ? `<section class="ens-bloc"><h2>${T('Les enseignants de l’Académie')}</h2><ul class="ens-equipe">${equipe.map(x => `<li><a href="#profil-${esc(x.id)}">${Y.avatarEleve(x, 'cl-av')}
        <span><b dir="auto">${esc(x.nom || t('Enseignant'))}</b><span dir="auto">${esc(x.specialite)}</span><em>${x.lecons} ${T(x.lecons === 1 ? 'leçon en ligne' : 'leçons en ligne')}</em></span></a></li>`).join('')}</ul></section>` : '';
    const remarque = r => r ? `<blockquote class="ens-remarque"><b>${T('Message du fondateur')}</b><p dir="auto">${esc(r)}</p></blockquote>` : '';
    const etat = (i, titre, corps) => `<section class="ens-bloc ens-etat">${ico(i)}<div><h2>${T(titre)}</h2>${corps}</div></section>`;
    const demande = () => `<section class="ens-bloc"><h2>${T('Demander un compte enseignant')}</h2><form class="propose ens-demande" novalidate>
        <label><span>${T('Votre spécialité')} *</span><input name="specialite" maxlength="100" required placeholder="${T('Ex. : résistance des matériaux')}" dir="auto"></label>
        <label><span>${T('Votre parcours et ce que vous voulez enseigner')} *</span><textarea name="motivation" rows="5" maxlength="1000" required dir="auto"></textarea></label>
        <div class="crow"><p class="pstatus" role="status" aria-live="polite"></p><button class="btn btn--primary btn--lg" type="submit">${T('Envoyer la demande')}</button></div></form></section>`;

    function carte(x) {
      const [lib, i] = STATUTS[x.statut], pl = A.playlists.find(p => p.id === x.playlist_id), c = Y.cat(x.categorie_id), ouvert = x.statut === 'attente' || x.statut === 'a_corriger';
      return `<li class="ens-lecon" data-id="${esc(x.id)}"><img src="https://i.ytimg.com/vi/${esc(x.youtube)}/mqdefault.jpg" alt="" loading="lazy" decoding="async">
        <div><span class="ens-statut ens-statut--${esc(x.statut)}">${ico(i)}${T(lib)}</span><h3 dir="auto">${esc(x.titre)}</h3>
          <p class="vmeta">${T(pl ? pl.titre : c ? c.titre : 'Vidéo indépendante')} · ${T(x.niveau)} · ${(x.quiz || []).length} ${T((x.quiz || []).length === 1 ? 'question' : 'questions')} · ${esc(jour(x.envoyee_le))}</p>
          ${remarque(x.remarque)}
          <div class="btns">${x.statut === 'publiee' && x.video_id ? `<a class="btn btn--sm btn--primary" href="#video-${esc(x.video_id)}">${ico('play')}${T('Voir la leçon')}</a>` : ''}
            ${ouvert ? `<button type="button" class="btn btn--sm btn--primary" data-ens-modifier>${ico('edit')}${T('Modifier')}</button>` : ''}
            ${x.statut !== 'publiee' ? `<button type="button" class="btn btn--sm btn--ghost" data-ens-retirer>${T('Retirer')}</button>` : ''}</div></div></li>`;
    }
    const questions = d => d.questions.length ? `<section class="ens-bloc"><h2>${T('Questions à répondre')} <small>${d.questions.length}</small></h2><ul class="ens-questions-recues">${d.questions.map(q => `<li data-question="${q.id}"><a href="#video-${esc(q.video_id)}">${T((Y.vid(q.video_id) || {}).titre || 'Vidéo')}</a>
        <p dir="auto">${esc(q.texte)}</p><span class="vmeta">${esc(q.auteur || t('Étudiant'))} · ${esc(jour(q.cree_le))}</span><div><button type="button" class="btn btn--sm btn--primary">${T('Répondre')}</button></div></li>`).join('')}</ul></section>` : '';
    function espace(d) {
      const n = s => d.lecons.filter(x => x.statut === s).length;
      return `<section class="ens-bloc"><div class="ens-tete"><h2>${T('Mes leçons')}</h2><button type="button" class="btn btn--primary" data-ens-nouvelle>${ico('play')}${T('Proposer une leçon')}</button></div>
        <dl class="ens-chiffres">${[['En ligne', n('publiee')], ['En attente', n('attente')], ['À corriger', n('a_corriger')]].map(([l, v]) => `<div><dt>${T(l)}</dt><dd>${v}</dd></div>`).join('')}</dl>
        ${d.lecons.length ? `<ul class="ens-lecons">${d.lecons.map(carte).join('')}</ul>` : `<p class="empty">${T('Aucune leçon proposée pour le moment.')}</p>`}</section>`;
    }
    function vue(d) {
      const e = d.compte, admin = Y.compte.estAdmin() ? `<p><a class="btn btn--ghost" href="admin.html#enseignants">${ico('external')}${T('Valider les demandes et les leçons')}</a></p>` : '';
      let h;
      if (!e) h = demande();
      else if (e.statut === 'actif') h = questions(d) + espace(d);
      else if (e.statut === 'demande') h = etat('clock', 'Demande envoyée', `<p>${T('Le fondateur étudie votre demande. Vous recevrez une notification.')}</p><p class="vmeta">${esc(jour(e.demande_le))}</p>`);
      else if (e.statut === 'retire') h = etat('lock', 'Accès enseignant arrêté', remarque(e.remarque)) + (d.lecons.length ? espace(d).replace(/<button[^>]*data-ens-(nouvelle|modifier)[^]*?<\/button>/g, '') : '');
      else {
        const libre = Date.parse(e.decide_le) + 7 * 864e5;
        h = etat('x', 'Demande non retenue', remarque(e.remarque) + (libre > Date.now() ? `<p>${T('Nouvelle demande possible à partir du')} <b>${esc(jour(libre))}</b></p>` : '')) + (libre > Date.now() ? '' : demande());
      }
      return admin + h + liste(d.equipe);
    }

    async function monter(root) {
      const z = root.querySelector('#ensZone'); if (!z || !utilisateur()) return;
      let d;
      try { d = await lire(); }
      catch (e) { if (z.isConnected) { z.innerHTML = `<div class="empty"><b>${T('Espace indisponible pour le moment.')}</b><p><button type="button" class="btn btn--primary">${T('Réessayer')}</button></p></div>`; z.querySelector('button').onclick = () => monter(root); } return; }
      if (!z.isConnected) return;
      const recharger = () => monter(root);
      z.innerHTML = vue(d);
      const f = z.querySelector('.ens-demande');
      if (f) f.addEventListener('submit', async ev => {
        ev.preventDefault();
        const msg = f.querySelector('.pstatus'), b = f.querySelector('[type=submit]'), s = f.elements.specialite.value.trim(), m = f.elements.motivation.value.trim();
        const non = (txt, el) => { msg.className = 'pstatus ko'; msg.textContent = t(txt); el.focus(); };
        if (s.length < 2) return non('Indiquez votre spécialité.', f.elements.specialite);
        if (m.length < 20) return non('Écrivez au moins une phrase (20 caractères).', f.elements.motivation);
        b.disabled = true;
        try { await rpc('demander_enseignant', { p_specialite: s, p_motivation: m }); Y.toast(t('Demande envoyée')); recharger(); }
        catch (e) { b.disabled = false; msg.className = 'pstatus ko'; msg.textContent = message(e); }
      });
      const nv = z.querySelector('[data-ens-nouvelle]'); if (nv) nv.addEventListener('click', () => editer(null, recharger));
      z.querySelectorAll('[data-question]').forEach(li => { const b = li.querySelector('button'); b.onclick = () => Y.repondreQuestion(li, d.questions.find(q => String(q.id) === li.dataset.question), d.sb, () => { Y.toast(t('Réponse envoyée')); recharger(); }); });
      z.querySelectorAll('.ens-lecon').forEach(li => {
        const x = d.lecons.find(y => y.id === li.dataset.id), m = li.querySelector('[data-ens-modifier]'), r = li.querySelector('[data-ens-retirer]');
        if (m) m.addEventListener('click', () => editer(x, recharger));
        if (r) r.addEventListener('click', async () => {
          if (!confirm(t('Retirer cette proposition ? Elle sera supprimée.'))) return;
          r.disabled = true;
          try { effacer(await rpc('proposition_retirer', { p_id: x.id })); recharger(); } catch (e) { r.disabled = false; Y.toast(message(e), 6000); }
        });
      });
    }

    async function nombrePages(fichier) {
      try {
        const b = new URL('js/vendor/pdfjs/', document.baseURI).href, m = await import(b + 'pdf.mjs'); m.GlobalWorkerOptions.workerSrc = b + 'pdf.worker.mjs';
        const doc = await m.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()) }).promise, n = doc.numPages; doc.loadingTask.destroy().catch(() => {}); return n <= 500 ? n : null;
      } catch (e) { return null; }
    }

    function editer(x, fini) {
      const f = x || store.get(BROUILLON, null) || {}, champ = (nom, lib, max, attrs, val) => `<label class="pf-champ"><span>${T(lib)}</span><input name="${nom}" maxlength="${max}" value="${esc(val == null ? f[nom] || '' : val)}" ${attrs || ''}></label>`;
      const choix = (q, i, n) => `<li><label class="ens-bonne"><input type="radio" name="bonne-${n}" value="${i}"${q.bonne === i ? ' checked' : ''} aria-label="${T('Bonne réponse')} ${LETTRES[i]}"><span>${LETTRES[i]}</span></label><input data-choix maxlength="300" value="${esc(q.choix[i] || '')}" aria-label="${T('Réponse')} ${LETTRES[i]}" dir="auto"></li>`;
      let num = 0;
      const question = q => { const n = ++num, nb = Math.max(4, q.choix.length); return `<li class="ens-question"><div class="ens-q-tete"><b>${T('Question')}</b><button type="button" class="btn btn--icon btn--ghost" data-q-retirer aria-label="${T('Retirer la question')}">${ico('x')}</button></div>
        <textarea data-q rows="2" maxlength="500" aria-label="${T('Question')}" dir="auto">${esc(q.q || '')}</textarea>
        <ol>${Array.from({ length: nb }, (_, i) => choix(q, i, n)).join('')}</ol>
        <input data-explication maxlength="1000" value="${esc(q.explication || '')}" placeholder="${T('Explication de la bonne réponse')}" aria-label="${T('Explication de la bonne réponse')}" dir="auto"></li>`; };
      const d = document.createElement('dialog'); d.className = 'pf-dialogue ens-dialogue';
      d.innerHTML = `<form novalidate><header><h2>${T(x ? 'Modifier la leçon' : 'Proposer une leçon')}</h2><button type="button" class="cl-fermer" aria-label="${T('Fermer')}">${ico('x')}</button></header>
        <div class="pf-corps">
          ${x ? remarque(x.remarque) : ''}
          ${champ('titre', 'Titre de la leçon', 120, 'dir="auto"')}
          ${champ('youtube', 'Lien de la vidéo YouTube', 200, 'inputmode="url" placeholder="https://youtu.be/…" dir="ltr"', f.youtube ? 'https://youtu.be/' + f.youtube : '')}
          <img class="ens-apercu" alt="${T('Aperçu de la vidéo')}" hidden>
          <label class="pf-champ"><span>${T('Formation')}</span><select name="playlist"><option value="">${T('Vidéo indépendante')}</option>${A.playlists.map(p => `<option value="${esc(p.id)}"${p.id === f.playlist_id ? ' selected' : ''}>${T(p.titre)}</option>`).join('')}</select></label>
          <label class="pf-champ" data-ens-theme><span>${T('Thème')}</span><select name="categorie">${A.categories.map(c => `<option value="${esc(c.id)}"${c.id === f.categorie_id ? ' selected' : ''}>${T(c.titre)}</option>`).join('')}</select></label>
          <div class="pf-duo"><label class="pf-champ"><span>${T('Niveau')}</span><select name="niveau">${NIVEAUX.map(n => `<option value="${n}"${n === f.niveau ? ' selected' : ''}>${T(n)}</option>`).join('')}</select></label>
            ${champ('duree', 'Durée (minutes:secondes)', 8, 'placeholder="12:30" dir="ltr"')}</div>
          <label class="pf-champ"><span>${T('Description')}</span><textarea name="description" rows="5" maxlength="2000" dir="auto">${esc(f.description || '')}</textarea></label>
          <div class="pf-champ"><span>${T('Questions du quiz')}</span><ol class="ens-questions">${(f.quiz || []).map(question).join('')}</ol><button type="button" class="btn btn--ghost btn--sm" data-q-ajouter>${T('Ajouter une question')}</button></div>
          <div class="pf-champ"><span>${T('Fiche PDF (10 Mo au plus)')}</span><div class="ens-fichier"><label class="btn btn--ghost btn--sm">${ico('file')}<span data-ens-nom></span><input type="file" accept="application/pdf,.pdf" hidden></label><button type="button" class="btn btn--icon btn--ghost" data-ens-sans aria-label="${T('Retirer le PDF')}">${ico('x')}</button></div></div>
          ${champ('fichier_titre', 'Titre de la fiche', 120, 'dir="auto"')}
          <label class="cl-switch ens-droits"><input type="checkbox" name="droits"><i></i><span>${T('J’ai créé cette vidéo et ces documents, ou j’ai le droit de les utiliser')}</span></label>
        </div><footer><p class="cpt-msg ko" role="alert"></p><button type="submit" class="btn btn--primary">${T('Envoyer au fondateur')}</button></footer></form>`;
      document.body.appendChild(d);
      const fo = d.querySelector('form'), E = fo.elements, msg = d.querySelector('.cpt-msg'), qs = d.querySelector('.ens-questions'), image = d.querySelector('.ens-apercu'), fi = d.querySelector('[type=file]');
      let fichier = x && x.fichier ? { chemin: x.fichier, pages: x.pages } : null, change = false, envoi = false;
      const lireQuiz = () => [...qs.children].map(li => { const cases = [...li.querySelectorAll('[data-choix]')].map(c => c.value.trim()), bon = li.querySelector('[type=radio]:checked'), garde = cases.map((c, i) => [c, i]).filter(([c]) => c);
        return { li, q: li.querySelector('[data-q]').value.trim(), choix: garde.map(([c]) => c), bonne: bon ? garde.findIndex(([, i]) => i === +bon.value) : -1, explication: li.querySelector('[data-explication]').value.trim() }; });
      const garder = () => { change = true; if (!x) store.set(BROUILLON, { titre: E.titre.value, youtube: idYoutube(E.youtube.value), playlist_id: E.playlist.value, categorie_id: E.categorie.value, niveau: E.niveau.value, duree: E.duree.value, description: E.description.value, fichier_titre: E.fichier_titre.value, quiz: lireQuiz().map(({ q, choix: c, bonne, explication }) => ({ q, choix: c, bonne, explication })) }); };
      const maj = () => {
        const y = idYoutube(E.youtube.value); image.hidden = !y; if (y) { const u = `https://i.ytimg.com/vi/${y}/mqdefault.jpg`; if (image.src !== u) image.src = u; }
        d.querySelector('[data-ens-theme]').hidden = !!E.playlist.value;
        d.querySelector('[data-ens-nom]').textContent = fichier ? (fichier.blob ? fichier.blob.name : t('PDF ajouté')) : t('Choisir un PDF');
        d.querySelector('[data-ens-sans]').hidden = !fichier; E.fichier_titre.closest('label').hidden = !fichier;
        d.querySelector('[data-q-ajouter]').hidden = qs.children.length >= 20;
      };
      const erreur = (txt, el) => { msg.textContent = t(txt); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); el.scrollIntoView({ block: 'center' }); } };
      const quitter = () => { if (d.open) d.close(); };
      const demander = () => { if (envoi) return; if (!x || !change || confirm(t('Fermer sans enregistrer ?'))) d.close(); };
      window.addEventListener('hashchange', quitter, { once: true });
      d.addEventListener('close', () => { window.removeEventListener('hashchange', quitter); d.remove(); });
      d.addEventListener('cancel', e => { e.preventDefault(); demander(); });
      d.querySelector('.cl-fermer').addEventListener('click', demander);
      fo.addEventListener('input', () => { garder(); maj(); });
      fi.addEventListener('change', async () => {
        const b = fi.files[0]; fi.value = ''; if (!b) return; msg.textContent = '';
        if (b.size > 10485760) return erreur('Ce PDF dépasse 10 Mo.');
        if (!(await b.slice(0, 1024).text()).includes('%PDF-')) return erreur('Choisissez un fichier PDF.');
        fichier = { blob: b, pages: await nombrePages(b) }; if (!E.fichier_titre.value) E.fichier_titre.value = b.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').slice(0, 120); garder(); maj();
      });
      d.querySelector('[data-ens-sans]').addEventListener('click', () => { fichier = null; garder(); maj(); });
      d.querySelector('[data-q-ajouter]').addEventListener('click', () => { qs.insertAdjacentHTML('beforeend', question({ choix: [], bonne: 0 })); garder(); maj(); qs.lastElementChild.querySelector('[data-q]').focus(); });
      qs.addEventListener('click', e => { const b = e.target.closest('[data-q-retirer]'); if (b) { b.closest('li').remove(); garder(); maj(); } });
      fo.addEventListener('submit', async e => {
        e.preventDefault(); if (envoi) return; msg.textContent = ''; fo.querySelectorAll('[aria-invalid]').forEach(y => y.removeAttribute('aria-invalid'));
        const v = n => E[n].value.trim(), yt = idYoutube(v('youtube')), quiz = lireQuiz().filter(q => q.q || q.choix.length || q.explication);
        if (v('titre').length < 3) return erreur('Donnez un titre à la leçon.', E.titre);
        if (!yt) return erreur('Lien YouTube incorrect. Exemple : https://youtu.be/…', E.youtube);
        if (v('duree') && !/^(\d{1,2}:)?\d{1,2}:\d{2}$/.test(v('duree'))) return erreur('Durée incorrecte. Exemple : 12:30', E.duree);
        if (v('description').length < 20) return erreur('Décrivez la leçon en une phrase au moins (20 caractères).', E.description);
        for (const q of quiz) {
          if (q.q.length < 3) return erreur('Écrivez la question.', q.li.querySelector('[data-q]'));
          if (q.choix.length < 2) return erreur('Écrivez au moins deux réponses.', q.li.querySelector('[data-choix]'));
          if (q.bonne < 0) return erreur('Cochez la bonne réponse.', q.li.querySelector('[type=radio]'));
        }
        if (fichier && v('fichier_titre').length < 3) return erreur('Donnez un titre à la fiche.', E.fichier_titre);
        if (!E.droits.checked) return erreur('Confirmez vos droits sur la vidéo et les documents.', E.droits);
        const b = fo.querySelector('[type=submit]'); envoi = true; b.disabled = true; b.textContent = t('Envoi…');
        let depose = null;
        try {
          let chemin = fichier && fichier.chemin;
          if (fichier && fichier.blob) {
            chemin = utilisateur().id + '/fiche-' + Date.now().toString(36) + '.pdf';
            const up = await (await Y.compte.client()).storage.from('propositions').upload(chemin, fichier.blob, { contentType: 'application/pdf', upsert: false });
            if (up.error) throw up.error; depose = chemin;
          }
          await rpc('proposition_enregistrer', { p_id: x ? x.id : null, p: { titre: v('titre'), youtube: yt, playlist: v('playlist'), categorie: v('categorie'), niveau: v('niveau'), duree: v('duree'), description: v('description'), droits: true,
            quiz: quiz.map(({ q, choix: c, bonne, explication }) => ({ q, choix: c, bonne, explication })), fichier: chemin || '', fichier_titre: chemin ? v('fichier_titre') : '', pages: chemin && fichier.pages ? String(fichier.pages) : '' } });
          if (x && x.fichier && x.fichier !== chemin) effacer(x.fichier);
          if (!x) store.set(BROUILLON, null);
          d.close(); Y.toast(t('Leçon envoyée au fondateur.')); fini();
        } catch (err) { effacer(depose); envoi = false; b.disabled = false; b.textContent = t('Envoyer au fondateur'); msg.textContent = message(err); }
      });
      maj(); d.showModal();
    }

    const crediter = root => {
      const a = root.querySelector('[data-enseignant]'); if (!a) return;
      enseignants().then(l => { const x = l.find(y => y.id === a.dataset.enseignant); if (x && x.nom) a.textContent = x.nom; });
    };
    document.addEventListener('ya-compte', () => { publics = null; });
    Y.onMount('video', crediter);
    Y.view('enseigner', () => `<div class="wrap page narrow ens">${Y.crumbs([['#tableau', T('Mon apprentissage')], ['', T('Enseigner')]])}${Y.head('Communauté', 'Enseigner sur l’Académie', 'Proposez vos leçons. Le fondateur les valide avant leur mise en ligne, avec votre nom.')}
      <div id="ensZone"><div class="ens-bloc squelette" aria-busy="true"><span class="sq sq-ligne"></span><span class="sq sq-ligne"></span></div></div></div>`, { title: 'Enseigner', nav: 'tableau', mount: root => monter(root) });
  });
})();
