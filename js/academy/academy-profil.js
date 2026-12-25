(function () {
  window.YA_PLUGINS = window.YA_PLUGINS || [];
  window.YA_PLUGINS.push(function (Y) {
    const { t, T, esc, ico, nf, lang } = Y;
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    const STATUTS = [['etudes', 'En études'], ['stage', 'Cherche un stage'], ['emploi', 'Cherche un emploi'], ['poste', 'En poste'], ['diplome', 'Diplômé(e)']];
    const SUGGESTIONS = ['SOLIDWORKS', 'CATIA', 'AutoCAD', 'ANSYS', 'MATLAB', 'Python', 'RDM', 'Mécanique des fluides', 'Thermodynamique', 'Éléments finis', 'Usinage', 'Impression 3D', 'Dessin industriel', 'FAO', 'Matériaux', 'Maintenance'];
    const LANGUES = ['Français', 'Arabe', 'Anglais', 'Espagnol', 'Allemand', 'Italien'];
    const TYPES = [['etudes', 'Études'], ['experience', 'Expérience']];
    const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()] || 'fr-FR';
    const SVG = {
      photo: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13.500" r="3.500"/>',
      ecole: '<path d="M2 9.500 12 5l10 4.500L12 14z"/><path d="M6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500M22 9.500V15"/>',
      travail: '<rect x="3" y="7.500" width="18" height="12" rx="2"/><path d="M9 7.500V5h6v2.500M3 12.500h18"/>',
      lieu: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
      statut: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>',
      langue: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.500 3.500 3.500 14.500 0 18M12 3c-3.500 3.500-3.500 14.500 0 18"/>',
      cadenas: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
    };
    const pic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${SVG[n]}</svg>`;
    const libelle = (liste, k) => (liste.find(x => x[0] === k) || [])[1] || '';
    const utilisateur = () => Y.compte && Y.compte.utilisateur && Y.compte.utilisateur();
    const annees = p => p.debut && p.fin ? p.debut + ' – ' + p.fin : p.debut ? p.debut + ' – ' + t('aujourd’hui') : p.fin || '';
    let actuel = null;

    const squelette = '<div class="pf-carte squelette" aria-busy="true"><span class="sq pf-sq-couv"></span><span class="sq pf-sq-photo"></span><span class="sq sq-ligne"></span></div>';
    const info = (i, html) => `<li>${i}<span>${html}</span></li>`;
    const bloc = (titre, contenu, extra) => `<section class="pf-bloc"><h2>${T(titre)}${extra || ''}</h2>${contenu}</section>`;
    const puces = (l, moi) => `<ul class="pf-puces">${l.map(x => `<li dir="auto">${esc(moi && LANGUES.includes(x) ? t(x) : x)}</li>`).join('')}</ul>`;

    function html(p, moi) {
      const f = p.fiche || {}, parcours = f.parcours || [], comp = f.competences || [], langues = f.langues || [], certs = p.certificats || [];
      const badges = Y.BADGES.filter(b => (p.badges || []).includes(b.id)), couv = f.couverture ? Y.urlPhoto(f.couverture) : '';
      const L = Math.max(1, p.niveau || 1), depuis = p.depuis ? new Date(p.depuis).toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }) : '';
      const infos = [
        f.etablissement ? info(pic('ecole'), `${T(['poste', 'diplome'].includes(f.statut) ? 'A étudié à' : 'Étudie à')} <b dir="auto">${esc(f.etablissement)}</b>${f.formation ? `<em dir="auto">${esc(f.formation)}</em>` : ''}`) : f.formation ? info(pic('ecole'), `<b dir="auto">${esc(f.formation)}</b>`) : '',
        f.ville ? info(pic('lieu'), `${T('Habite à')} <b dir="auto">${esc(f.ville)}</b>`) : '',
        depuis ? info(ico('calendar'), `${T('Membre depuis')} <b>${esc(depuis)}</b>`) : '',
        f.linkedin ? info(ico('linkedin'), `<a href="${esc(f.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>`) : ''
      ].join('');
      const vide = moi && !f.bio && !f.statut && !f.etablissement && !parcours.length && !comp.length;
      const gauche = [
        bloc('Infos', `${f.bio ? `<p class="pf-bio" dir="auto">${esc(f.bio)}</p>` : ''}<ul class="pf-infos">${infos}</ul>`),
        comp.length ? bloc('Compétences', puces(comp)) : '',
        langues.length ? bloc('Langues', puces(langues, true)) : ''
      ].join('');
      const droite = [
        vide ? `<section class="pf-bloc pf-vide"><h2>${T('Présentez-vous à la communauté')}</h2><button type="button" class="btn btn--primary" data-pf-modifier>${ico('edit')}${T('Compléter mon profil')}</button></section>` : '',
        parcours.length ? bloc('Parcours', `<ol class="pf-parcours">${parcours.map(x => `<li>${pic(x.type === 'experience' ? 'travail' : 'ecole')}<span><b dir="auto">${esc(x.lieu)}</b>${x.titre ? `<span dir="auto">${esc(x.titre)}</span>` : ''}${annees(x) ? `<em>${esc(annees(x))}</em>` : ''}</span></li>`).join('')}</ol>`) : '',
        certs.length ? bloc('Certificats obtenus', `<ul class="pf-certs">${certs.map(c => `<li>${ico('award')}<b>${T(c)}</b></li>`).join('')}</ul>`, ` <small>${certs.length}</small>`) : '',
        bloc('Badges', badges.length ? `<div class="cl-fiche-badges">${badges.map(b => `<div class="cl-fb">${Y.medal(Object.assign({}, b, { p: () => [1, 1] }), true)}<span>${T(b.titre)}</span></div>`).join('')}</div>` : `<p class="vmeta">${T('Aucun badge pour le moment.')}</p>`, ` <small>${badges.length} / ${Y.BADGES.length}</small>`)
      ].join('');
      return `<div class="pf-carte">
          <div class="pf-couv${couv ? '' : ' pf-couv--vide'}">${couv ? `<img src="${esc(couv)}" alt="" decoding="async">` : ''}
            ${moi ? `<span class="pf-couv-act"><label class="btn btn--sm">${pic('photo')}<span>${T(couv ? 'Changer la couverture' : 'Ajouter une couverture')}</span><input type="file" accept="image/*" data-pf-couv hidden></label>
              ${couv ? `<button type="button" class="btn btn--sm btn--icon" data-pf-couv-retirer aria-label="${T('Retirer la couverture')}">${ico('x')}</button>` : ''}</span>` : ''}</div>
          <div class="pf-tete">
            <div class="pf-photo">${p.photo ? `<button type="button" data-pf-zoom aria-label="${T('Agrandir la photo')}">${Y.avatarEleve(p, 'pf-av')}</button>` : Y.avatarEleve(p, 'pf-av')}
              ${moi ? `<label class="pf-photo-act" title="${T('Changer la photo de profil')}">${pic('photo')}<input type="file" accept="image/*" data-pf-photo hidden aria-label="${T('Changer la photo de profil')}"></label>` : ''}</div>
            <div class="pf-nom"><h1 dir="auto">${esc(p.nom || t('Étudiant'))}</h1>${p.fondateur ? `<span class="cl-tag">${T('Fondateur')}</span>` : ''}
              <a class="pf-grade" href="${moi ? '#badges' : '#classement'}">${Y.insignia(L, 'cl-fiche-ins')}${esc(Y.gradeName(L))} · ${T('Niveau')} ${L} · ${nf(p.xp || 0)} XP</a>
              ${f.statut ? `<p class="pf-statut pf-statut--${esc(f.statut)}">${pic('statut')}<span>${T(libelle(STATUTS, f.statut))}${f.statut_detail ? ` · <span dir="auto">${esc(f.statut_detail)}</span>` : ''}</span></p>` : ''}</div>
            <div class="pf-actions">${moi
              ? `<button type="button" class="btn btn--primary" data-pf-modifier>${ico('edit')}${T('Modifier le profil')}</button><a class="btn btn--ghost" href="#partage">${ico('link')}${T('Partager')}</a>`
              : `<a class="btn btn--primary" href="#messages-u-${esc(p.id)}">${ico('mail')}${T('Envoyer un message')}</a>${Y.compte.estAdmin() && p.fiche ? `<button type="button" class="btn btn--ghost" data-pf-vider>${T('Effacer les informations')}</button>` : ''}`}</div>
          </div>
          ${moi && p.fiche && !p.fiche_visible ? `<p class="pf-prive">${pic('cadenas')}${T('Informations visibles par vous seulement')}</p>` : ''}
        </div>
        <div class="pf-cols"><div>${gauche}</div><div>${droite}</div></div>`;
    }

    async function lire(id) {
      const sb = await Y.compte.client(), moi = utilisateur().id;
      const [r, v] = await Promise.all([sb.rpc('profil_membre', { p_id: id }), id === moi ? sb.from('profils_fiches').select('visible').eq('user_id', moi).maybeSingle() : null]);
      if (r.error) throw r.error;
      if (r.data) r.data.fiche_visible = !v || !v.data || v.data.visible;
      return r.data;
    }
    async function enregistrer(champs) {
      const sb = await Y.compte.client();
      const { error } = await sb.from('profils_fiches').upsert(Object.assign({ user_id: utilisateur().id }, champs), { onConflict: 'user_id' });
      if (error) throw error;
    }
    async function monter(root, brut) {
      const zone = root.querySelector('#pfZone'); if (!zone) return;
      const u = utilisateur(); if (!u) return;
      const id = brut || u.id, moi = id === u.id;
      const absent = () => { zone.innerHTML = `<div class="empty"><b>${T('Profil introuvable')}</b><p><a class="btn btn--primary" href="#classement">${T('Classement')}</a></p></div>`; };
      if (!UUID.test(id)) return absent();
      if (actuel && actuel.id === id) dessiner(zone, actuel, moi);
      let p;
      try { p = await lire(id); }
      catch (e) { if (zone.isConnected && !(actuel && actuel.id === id)) { zone.innerHTML = `<div class="empty"><b>${T('Profil indisponible pour le moment.')}</b><p><button type="button" class="btn btn--primary" data-pf-reessayer>${T('Réessayer')}</button></p></div>`; zone.querySelector('[data-pf-reessayer]').onclick = () => monter(root, brut); } return; }
      if (!zone.isConnected) return;
      if (!p) { actuel = null; return absent(); }
      if (JSON.stringify(p) === JSON.stringify(actuel) && zone.querySelector('.pf-tete')) return;
      actuel = p; dessiner(zone, p, moi);
    }
    function dessiner(zone, p, moi) {
      zone.innerHTML = html(p, moi);
      document.title = (p.nom || t('Étudiant')) + ' · Yousfi Academy';
      const recharger = () => monter(zone.parentNode, moi ? '' : p.id);
      zone.querySelectorAll('[data-pf-modifier]').forEach(b => b.addEventListener('click', () => editer(p, recharger)));
      const z = zone.querySelector('[data-pf-zoom]'); if (z) z.addEventListener('click', () => agrandir(p));
      const ph = zone.querySelector('[data-pf-photo]');
      if (ph) ph.addEventListener('change', async () => {
        const f = ph.files[0]; ph.value = ''; if (!f) return;
        Y.toast(t('Envoi de la photo…'));
        try { await Y.compte.changerPhoto(f); Y.toast(t('Photo de profil enregistrée.')); } catch (e) { Y.toast(messagePhoto(e), 6000); }
      });
      const cv = zone.querySelector('[data-pf-couv]');
      if (cv) cv.addEventListener('change', async () => {
        const f = cv.files[0]; cv.value = ''; if (!f) return;
        Y.toast(t('Envoi de la photo…'));
        try { await envoyerCouverture(f, p.fiche && p.fiche.couverture); await recharger(); Y.toast(t('Couverture enregistrée.')); } catch (e) { Y.toast(messagePhoto(e), 6000); }
      });
      const rt = zone.querySelector('[data-pf-couv-retirer]');
      if (rt) rt.addEventListener('click', async () => {
        rt.disabled = true;
        try { await enregistrer({ couverture: null }); oublier(p.fiche.couverture); await recharger(); } catch (e) { rt.disabled = false; Y.toast(t('Impossible pour le moment. Réessayez.')); }
      });
      const vd = zone.querySelector('[data-pf-vider]');
      if (vd) vd.addEventListener('click', async () => {
        if (!confirm(t('Effacer définitivement les informations de ce profil ?'))) return;
        vd.disabled = true;
        const { error } = await (await Y.compte.client()).rpc('admin_vider_fiche', { p_id: p.id });
        if (error) { vd.disabled = false; Y.toast(t('Impossible pour le moment. Réessayez.')); return; }
        recharger();
      });
    }
    const messagePhoto = e => t(e.message === 'format' ? 'Choisissez une image (JPEG, PNG, WebP…).' : e.message === 'taille' ? 'Image trop lourde (15 Mo au plus).' : 'Envoi de la photo impossible. Réessayez.');
    const oublier = async chemin => { if (chemin) try { await (await Y.compte.client()).storage.from('avatars').remove([chemin]); } catch (e) {} };

    async function envoyerCouverture(fichier, ancienne) {
      if (fichier.size > 15e6) throw new Error('taille');
      let src;
      try {
        if (window.YASupa.estHeic && await window.YASupa.estHeic(fichier)) src = await window.YASupa.decoderHeic(fichier);
        else { src = new Image(); src.src = URL.createObjectURL(fichier); await src.decode(); }
      } catch (e) { throw new Error('format'); }
      const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, W = Math.min(1440, Math.max(720, w)), H = Math.round(W / 3), k = Math.max(W / w, H / h);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').drawImage(src, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
      if (src.close) src.close(); else URL.revokeObjectURL(src.src);
      const bl = (type, q) => new Promise(ok => c.toBlob(ok, type, q));
      let b = await bl('image/webp', .84); if (!b || b.type !== 'image/webp') b = await bl('image/jpeg', .84);
      if (!b) throw new Error('format');
      const sb = await Y.compte.client(), chemin = utilisateur().id + '/couv-' + Date.now().toString(36) + (b.type === 'image/webp' ? '.webp' : '.jpg');
      const up = await sb.storage.from('avatars').upload(chemin, b, { contentType: b.type, cacheControl: '31536000', upsert: false });
      if (up.error) throw up.error;
      try { await enregistrer({ couverture: chemin }); } catch (e) { oublier(chemin); throw e; }
      oublier(ancienne);
    }

    function dialogue(classe, contenu) {
      const d = document.createElement('dialog'); d.className = classe; d.innerHTML = contenu;
      document.body.appendChild(d); d.addEventListener('close', () => d.remove());
      const quitter = () => { if (d.open) d.close(); }; window.addEventListener('hashchange', quitter, { once: true });
      d.showModal(); return d;
    }
    function agrandir(p) {
      const d = dialogue('pf-zoom', `<img src="${esc(Y.urlPhoto(p.photo))}" alt="${esc(p.nom || '')}"><button type="button" class="cl-fermer" aria-label="${T('Fermer')}">${ico('x')}</button>`);
      d.addEventListener('click', () => d.close());
    }

    function editer(p, fini) {
      const f = p.fiche || {}, etiq = { competences: (f.competences || []).slice(), langues: (f.langues || []).slice() }, MAX = { competences: 15, langues: 6 };
      const champ = (nom, lib, max, attrs) => `<label class="pf-champ"><span>${T(lib)}</span><input name="${nom}" maxlength="${max}" value="${esc(f[nom] || '')}" dir="auto" ${attrs || ''}></label>`;
      const zoneEtiq = (nom, lib, sug) => `<div class="pf-champ" data-etiq="${nom}"><span>${T(lib)}</span><ul class="pf-puces pf-puces--edit"></ul>
        <span class="pf-ajout"><input maxlength="40" aria-label="${T(lib)}" dir="auto" enterkeyhint="done"><button type="button" class="btn btn--ghost btn--sm">${T('Ajouter')}</button></span><span class="pf-sugg" data-sugg="${esc(JSON.stringify(sug))}"></span></div>`;
      const ligne = x => `<li><select data-p="type" aria-label="${T('Type')}">${TYPES.map(([k, n]) => `<option value="${k}"${k === x.type ? ' selected' : ''}>${T(n)}</option>`).join('')}</select>
        <button type="button" class="btn btn--icon btn--ghost" data-p-retirer aria-label="${T('Retirer')}">${ico('x')}</button>
        <input data-p="lieu" maxlength="100" value="${esc(x.lieu || '')}" placeholder="${T('Établissement ou entreprise')}" aria-label="${T('Établissement ou entreprise')}" dir="auto">
        <input data-p="titre" maxlength="100" value="${esc(x.titre || '')}" placeholder="${T('Diplôme ou poste')}" aria-label="${T('Diplôme ou poste')}" dir="auto">
        <input data-p="debut" inputmode="numeric" maxlength="4" value="${esc(x.debut || '')}" placeholder="${T('Début (année)')}" aria-label="${T('Début (année)')}">
        <input data-p="fin" inputmode="numeric" maxlength="4" value="${esc(x.fin || '')}" placeholder="${T('Fin (année)')}" aria-label="${T('Fin (année)')}"></li>`;
      const d = dialogue('pf-dialogue', `<form novalidate><header><h2>${T('Modifier le profil')}</h2><button type="button" class="cl-fermer" aria-label="${T('Fermer')}">${ico('x')}</button></header>
        <div class="pf-corps">
          <label class="pf-champ"><span>${T('Présentation')}</span><textarea name="bio" maxlength="200" rows="3" dir="auto">${esc(f.bio || '')}</textarea></label>
          <fieldset class="pf-champ"><legend>${T('Situation actuelle')}</legend><div class="pf-choix">${STATUTS.map(([k, n]) => `<label><input type="radio" name="statut" value="${k}"${f.statut === k ? ' checked' : ''}><span>${T(n)}</span></label>`).join('')}</div></fieldset>
          ${champ('statut_detail', 'Précision (poste, domaine recherché…)', 100)}
          <div class="pf-duo">${champ('etablissement', 'Établissement actuel', 100, 'autocomplete="organization"')}${champ('formation', 'Formation actuelle', 100)}</div>
          <div class="pf-duo">${champ('ville', 'Ville', 60, 'autocomplete="address-level2"')}${champ('linkedin', 'Lien LinkedIn', 200, 'type="url" inputmode="url"')}</div>
          <div class="pf-champ"><span>${T('Parcours')}</span><ol class="pf-lignes">${(f.parcours || []).map(ligne).join('')}</ol><button type="button" class="btn btn--ghost btn--sm" data-p-ajouter>${T('Ajouter une étape')}</button></div>
          ${zoneEtiq('competences', 'Compétences', SUGGESTIONS)}${zoneEtiq('langues', 'Langues', LANGUES)}
          <label class="cl-switch"><input type="checkbox" name="visible"${p.fiche_visible === false ? '' : ' checked'}><span><b>${T('Montrer ces informations aux autres étudiants')}</b></span></label>
        </div>
        <footer><p class="cpt-msg ko" role="alert"></p><button type="button" class="btn btn--ghost" data-annuler>${T('Annuler')}</button><button type="submit" class="btn btn--primary">${T('Enregistrer')}</button></footer></form>`);
      const fo = d.querySelector('form'), msg = d.querySelector('.cpt-msg'), lignes = d.querySelector('.pf-lignes'), plus = d.querySelector('[data-p-ajouter]');
      let change = false;
      fo.addEventListener('input', () => { change = true; });
      const quitter = () => { if (!change || confirm(t('Quitter sans enregistrer ?'))) d.close(); };
      d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); quitter(); });
      d.querySelector('.cl-fermer').onclick = quitter; d.querySelector('[data-annuler]').onclick = quitter;
      const majPlus = () => { plus.hidden = lignes.children.length >= 10; };
      plus.addEventListener('click', () => { lignes.insertAdjacentHTML('beforeend', ligne({ type: 'etudes' })); change = true; majPlus(); lignes.lastElementChild.querySelector('[data-p="lieu"]').focus(); });
      lignes.addEventListener('click', e => { const b = e.target.closest('[data-p-retirer]'); if (b) { b.closest('li').remove(); change = true; majPlus(); } });
      majPlus();
      const ajouts = [...d.querySelectorAll('[data-etiq]')].map(z => {
        const nom = z.dataset.etiq, l = etiq[nom], ul = z.querySelector('ul'), inp = z.querySelector('input'), sg = z.querySelector('.pf-sugg'), sug = JSON.parse(sg.dataset.sugg);
        const montrer = x => nom === 'langues' && LANGUES.includes(x) ? t(x) : x;
        const dessine = () => {
          ul.innerHTML = l.map((x, i) => `<li><span dir="auto">${esc(montrer(x))}</span><button type="button" data-i="${i}" aria-label="${T('Retirer')} : ${esc(montrer(x))}">${ico('x')}</button></li>`).join(''); ul.hidden = !l.length;
          const reste = l.length >= MAX[nom] ? [] : sug.filter(x => !l.includes(x)).slice(0, 8);
          sg.innerHTML = reste.map(x => `<button type="button" data-s="${esc(x)}">+ ${esc(nom === 'langues' ? t(x) : x)}</button>`).join('');
          z.querySelector('.pf-ajout').hidden = l.length >= MAX[nom];
        };
        const ajouter = v => { v.split(/[,;\n]/).map(x => x.trim().slice(0, 40)).filter(Boolean).forEach(x => { if (l.length < MAX[nom] && !l.some(y => y.toLowerCase() === x.toLowerCase())) { l.push(x); change = true; } }); dessine(); };
        const valider = () => { if (inp.value.trim()) { ajouter(inp.value); inp.value = ''; } };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); valider(); } });
        z.querySelector('.pf-ajout button').addEventListener('click', () => { valider(); inp.focus(); });
        ul.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { l.splice(+b.dataset.i, 1); change = true; dessine(); } });
        sg.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) ajouter(b.dataset.s); });
        dessine(); return valider;
      });
      const erreur = (texte, el) => { msg.textContent = t(texte); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } };
      fo.addEventListener('submit', async e => {
        e.preventDefault(); ajouts.forEach(v => v()); msg.textContent = ''; fo.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
        const v = n => fo.elements[n].value.trim() || null, an = new Date().getFullYear() + 10;
        let lk = v('linkedin');
        if (lk) {
          lk = lk.replace(/^http:/i, 'https:'); if (!/^https:/i.test(lk)) lk = 'https://' + lk; lk = lk.split(/[?#]/)[0];
          try { lk = new URL(lk).href; } catch (x) { lk = ''; }
          if (!/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/[A-Za-z0-9%_./-]+$/.test(lk)) return erreur('Lien LinkedIn incorrect. Exemple : linkedin.com/in/votre-nom', fo.elements.linkedin);
        }
        const parcours = [];
        for (const li of lignes.children) {
          const g = n => li.querySelector(`[data-p="${n}"]`), x = {}; ['type', 'lieu', 'titre', 'debut', 'fin'].forEach(n => { x[n] = g(n).value.trim(); });
          if (!x.lieu && !x.titre && !x.debut && !x.fin) continue;
          if (!x.lieu) return erreur('Indiquez l’établissement ou l’entreprise.', g('lieu'));
          for (const n of ['debut', 'fin']) if (x[n] && !(/^(19|20)\d\d$/.test(x[n]) && +x[n] <= an)) return erreur('Année incorrecte. Exemple : 2024', g(n));
          if (x.debut && x.fin && +x.fin < +x.debut) return erreur('L’année de fin est avant l’année de début.', g('fin'));
          parcours.push(x);
        }
        parcours.sort((a, b) => (+(b.fin || (b.debut ? 9999 : 0)) - +(a.fin || (a.debut ? 9999 : 0))) || (+b.debut - +a.debut));
        const ok = fo.querySelector('[type=submit]'); ok.disabled = true;
        const st = fo.querySelector('[name=statut]:checked');
        try {
          await enregistrer({ bio: v('bio'), statut: st ? st.value : null, statut_detail: v('statut_detail'), etablissement: v('etablissement'), formation: v('formation'), ville: v('ville'), linkedin: lk,
            competences: etiq.competences, langues: etiq.langues, parcours, visible: fo.elements.visible.checked });
        } catch (x) { ok.disabled = false; return erreur('Impossible pour le moment. Réessayez.'); }
        d.close(); Y.toast(t('Profil enregistré.')); fini();
      });
    }

    document.addEventListener('ya-compte', () => { const u = utilisateur(); if (!u) actuel = null; });
    Y.view('profil', () => `<div class="wrap page pf">${Y.crumbs([['#tableau', T('Mon apprentissage')], ['', T('Profil')]])}<div id="pfZone">${squelette}</div></div>`, { title: 'Profil', nav: 'tableau', mount: (root, id) => monter(root, id) });
  });
})();
