(function () {
  window.YA_PLUGINS = window.YA_PLUGINS || [];
  window.YA_PLUGINS.push(function (Y) {
    const { t, T, esc, ico, nf, lang, store } = Y;
    const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[lang()] || 'fr-FR';
    const jour = d => new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' });
    const utilisateur = () => Y.compte && Y.compte.utilisateur && Y.compte.utilisateur();
    const rpc = async (nom, args) => { const { data, error } = await (await Y.compte.client()).rpc(nom, args); if (error) throw error; return data; };

    Y.xp(() => [{ k: 'Invitations réussies', ico: 'gears', v: store.get('ya-parrainage-xp', 0) || 0, rule: '+100 ' + t('par ami') }]);

    async function monterParrainage(root) {
      const z = root.querySelector('#parrainageZone'); if (!z || !utilisateur()) return;
      let d;
      try { d = await rpc('mon_parrainage'); }
      catch (e) { if (z.isConnected) { z.innerHTML = `<div class="empty"><b>${T('Espace indisponible pour le moment.')}</b><p><button type="button" class="btn btn--primary">${T('Réessayer')}</button></p></div>`; z.querySelector('button').onclick = () => monterParrainage(root); } return; }
      if (!z.isConnected) return;
      const url = location.origin + location.pathname.replace(/[^/]*$/, 'academy.html') + '?parrain=' + encodeURIComponent(d.code), reussies = d.amis.filter(a => a.valide).length;
      const message = t('Rejoins-moi sur Yousfi Academy : des cours de génie mécanique gratuits.') + ' ' + url;
      z.innerHTML = `<p class="par-regle">${T('+100 XP pour vous et +50 XP pour votre ami quand il termine sa première leçon. Jusqu’à 20 amis récompensés.')}</p>
        <div class="partage-lien"><input readonly value="${esc(url)}" dir="ltr" aria-label="${T('Votre lien d’invitation')}"><button type="button" class="btn" data-copier>${ico('link')}${T('Copier le lien')}</button></div>
        <div class="partage-actions">${navigator.share ? `<button type="button" class="btn btn--primary" data-envoyer>${ico('send')}${T('Partager')}</button>` : ''}
          <a class="btn ${navigator.share ? 'btn--ghost' : 'btn--primary'}" href="https://wa.me/?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">${ico('chat')}WhatsApp</a></div>
        <dl class="ens-chiffres par-chiffres">${[['Amis inscrits', d.amis.length], ['Première leçon terminée', reussies], ['XP gagnés', d.xp || 0]].map(([l, v]) => `<div><dt>${T(l)}</dt><dd>${nf(v)}</dd></div>`).join('')}</dl>
        ${d.amis.length ? `<ul class="par-amis">${d.amis.map(a => `<li>${Y.avatarEleve(a, 'cl-av')}<span><b dir="auto">${esc(a.nom || t('Étudiant'))}</b><em>${T(a.valide ? 'Première leçon terminée' : 'Inscrit, première leçon à terminer')}</em></span>${a.valide ? ico('checkc') : ico('clock')}</li>`).join('')}</ul>` : `<p class="empty">${T('Aucun ami inscrit pour le moment.')}</p>`}`;
      z.querySelector('[data-copier]').onclick = async () => {
        const i = z.querySelector('input'); let ok = false;
        try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { i.select(); try { ok = document.execCommand('copy'); } catch (x) {} }
        Y.toast(t(ok ? 'Lien copié' : 'Impossible pour le moment. Réessayez.'));
      };
      const p = z.querySelector('[data-envoyer]'); if (p) p.onclick = () => navigator.share({ title: 'Yousfi Academy', text: t('Rejoins-moi sur Yousfi Academy : des cours de génie mécanique gratuits.'), url }).catch(() => {});
    }
    Y.view('inviter', () => `<div class="wrap page narrow">${Y.crumbs([['#tableau', T('Profil')], ['', T('Inviter un ami')]])}${Y.head('Communauté', 'Inviter un ami', '')}
      <div id="parrainageZone"><div class="squelette" aria-busy="true"><span class="sq sq-ligne"></span><span class="sq" style="height:44px;width:70%"></span></div></div></div>`, { title: 'Inviter un ami', nav: 'tableau', mount: root => monterParrainage(root) });

    const note = n => n.toLocaleString(LOC(), { maximumFractionDigits: 1 });
    const etoiles = n => `<span class="etoiles" role="img" aria-label="${note(n)} ${T('sur 5')}">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= Math.round(n) ? 'on' : ''}">${ico('star')}</span>`).join('')}</span>`;
    const ETATS = { attente: 'En attente de validation', publie: 'En ligne', refuse: 'Non publié' };

    async function monterAvis(root, id) {
      const apres = root.querySelector('.course-main .trainer'), moi = utilisateur(); if (!apres || !moi) return;
      let publies, mien, fini;
      try {
        const sb = await Y.compte.client();
        const [a, b, c] = await Promise.all([rpc('avis_publics', { p_playlist: id }), sb.from('avis_formations').select('*').eq('playlist_id', id).eq('user_id', moi.id).maybeSingle(), rpc('formation_finie', { p_playlist: id })]);
        if (b.error) throw b.error;
        publies = a || []; mien = b.data; fini = !!c;
      } catch (e) { return; }
      if (!apres.isConnected) return;
      const vieux = root.querySelector('.avis-bloc'); if (vieux) vieux.remove();
      root.querySelectorAll('[data-avis-resume]').forEach(x => x.remove());
      if (!publies.length && !mien && !fini) return;
      const moy = publies.length ? publies.reduce((s, x) => s + x.note, 0) / publies.length : 0, nb = `${publies.length} ${t(publies.length === 1 ? 'avis' : 'avis reçus')}`;
      const box = document.createElement('section'); box.className = 'box avis-bloc'; box.id = 'avis';
      box.innerHTML = `<h2>${T('Avis des étudiants')}</h2>
        ${publies.length ? `<p class="avis-moyenne"><b>${note(moy)}</b>${etoiles(moy)}<span>${nb}</span></p>` : ''}
        ${mien ? `<div class="avis-mien"><div><b>${T('Votre avis')}</b> <span class="vmeta">${T(ETATS[mien.statut])}</span></div>${etoiles(mien.note)}${mien.commentaire ? `<p dir="auto">${esc(mien.commentaire)}</p>` : ''}
          <div class="btns"><button type="button" class="btn btn--sm btn--ghost" data-avis-modifier>${T('Modifier')}</button><button type="button" class="btn btn--sm btn--ghost" data-avis-retirer>${T('Retirer')}</button></div></div>` : ''}
        ${mien || fini ? `<form class="cform avis-form"${mien ? ' hidden' : ''} novalidate><fieldset><legend>${T('Votre note')}</legend>${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="note" value="${i}"${mien && mien.note === i ? ' checked' : ''} aria-label="${i} ${T('sur 5')}">${ico('star')}</label>`).join('')}</fieldset>
          <label class="avis-champ"><span>${T('Votre commentaire (facultatif)')}</span><textarea name="commentaire" rows="3" maxlength="600" dir="auto">${esc(mien && mien.commentaire || '')}</textarea></label>
          <div class="crow"><p class="pstatus" role="status" aria-live="polite"></p><button type="submit" class="btn btn--primary">${T('Envoyer mon avis')}</button></div></form>` : ''}
        ${publies.length ? `<ul class="avis-liste">${publies.map(x => `<li>${Y.avatarEleve(x, 'cl-av')}<div><b dir="auto">${esc(x.nom || t('Étudiant'))}</b>${etoiles(x.note)}<span class="vmeta">${esc(jour(x.le))}</span>${x.commentaire ? `<p dir="auto">${esc(x.commentaire)}</p>` : ''}</div></li>`).join('')}</ul>` : ''}`;
      apres.insertAdjacentElement('afterend', box);
      const faits = root.querySelector('.ch-facts');
      if (faits && publies.length) { const li = document.createElement('li'); li.dataset.avisResume = ''; li.innerHTML = `${ico('star')}${note(moy)} / 5 · ${nb}`; faits.appendChild(li); }
      const f = box.querySelector('form'), recharger = () => monterAvis(root, id);
      if (f) {
        const peindre = () => { const n = Number((f.querySelector('[name=note]:checked') || {}).value || 0); f.querySelectorAll('fieldset label').forEach((l, i) => l.classList.toggle('on', i < n)); };
        f.addEventListener('change', peindre); peindre();
        f.addEventListener('submit', async e => {
          e.preventDefault();
          const msg = f.querySelector('.pstatus'), b = f.querySelector('[type=submit]'), n = f.querySelector('[name=note]:checked'), c = f.elements.commentaire.value.trim();
          const non = (m, el) => { msg.className = 'pstatus ko'; msg.textContent = t(m); if (el) el.focus(); };
          if (!n) return non('Choisissez une note de 1 à 5.', f.querySelector('[name=note]'));
          if (c && c.length < 3) return non('Commentaire trop court.', f.elements.commentaire);
          b.disabled = true;
          try { await rpc('avis_enregistrer', { p_playlist: id, p_note: Number(n.value), p_commentaire: c }); Y.toast(t('Merci ! Votre avis sera affiché après l’accord du fondateur.'), 6000); recharger(); }
          catch (x) { b.disabled = false; non(x.code === 'YA201' ? 'Terminez la formation pour donner votre avis.' : 'Impossible pour le moment. Réessayez.'); }
        });
      }
      const m = box.querySelector('[data-avis-modifier]'); if (m) m.onclick = () => { f.hidden = false; box.querySelector('.avis-mien').hidden = true; (f.querySelector('[name=note]:checked') || f.querySelector('[name=note]')).focus(); };
      const r = box.querySelector('[data-avis-retirer]'); if (r) r.onclick = async () => {
        if (!confirm(t('Supprimer votre avis ?'))) return;
        r.disabled = true; try { await rpc('avis_retirer', { p_playlist: id }); recharger(); } catch (e) { r.disabled = false; Y.toast(t('Impossible pour le moment. Réessayez.'), 6000); }
      };
    }
    Y.onMount('playlist', (root, id) => { monterAvis(root, id); });
    document.addEventListener('ya-compte', () => { const m = /^#playlist-(.+)$/.exec(location.hash), v = document.getElementById('view'); if (m && v && !v.querySelector('.avis-bloc')) monterAvis(v, decodeURIComponent(m[1])); });
  });
})();
