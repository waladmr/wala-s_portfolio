/* =====================================================================
   Yousfi Academy — Questions des étudiants sous chaque vidéo (onglet « Questions »)
   Enregistrées dans la base (table « questions ») : visibles par tous les comptes connectés,
   le fondateur (admin) y répond depuis la même page. Remplace les commentaires locaux.
   ===================================================================== */
window.YA_PLUGINS = window.YA_PLUGINS || [];
window.YA_PLUGINS.push(function (Y) {
  const { T, t, esc } = Y;
  const LOC = () => ({ fr: 'fr-FR', en: 'en-GB', es: 'es-ES', ar: 'ar-TN' })[Y.lang()] || 'fr-FR';
  const date = d => { try { return new Date(d).toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };

  async function monter(root, videoId) {
    const ancien = root.querySelector('.comments'); if (!ancien || !Y.compte) return;
    const box = ancien.cloneNode(false); box.classList.add('questions'); ancien.replaceWith(box);   // on retire l'ancien système local
    box.innerHTML = `<p class="vmeta">${T('Chargement…')}</p>`;
    let sb;
    try { sb = await Y.compte.client(); } catch (e) { box.innerHTML = `<p class="empty">${T('Questions indisponibles hors ligne.')}</p>`; return; }

    const dessiner = async () => {
      const moi = Y.compte.utilisateur(), admin = Y.compte.estAdmin();
      const { data, error } = await sb.from('questions').select('*').eq('video_id', videoId).order('cree_le', { ascending: false });
      if (error) { box.innerHTML = `<p class="empty">${T('Questions indisponibles pour le moment.')}</p>`; return; }
      // questions déjà signalées par ce compte (table ajoutée par 07-corrections-avant-phase2.sql ; absente = rien)
      const signales = new Set();
      if (moi && !admin && (data || []).length) {
        const r = await sb.from('signalements').select('question_id').in('question_id', data.map(q => q.id));
        (r.data || []).forEach(x => signales.add(x.question_id));
      }
      box.innerHTML = `
        <form class="cform q-form">
          <textarea name="texte" maxlength="1000" rows="3" required placeholder="${T('Une question sur cette leçon ? Écrivez-la ici, le fondateur vous répondra.')}" aria-label="${T('Votre question')}"></textarea>
          <div class="crow"><span class="cnote">${T('Visible par les étudiants connectés, avec votre prénom.')}</span><button class="btn btn--primary" type="submit">${T('Publier')}</button></div>
        </form>
        <div class="clist">${(data || []).length ? data.map(q => `
          <div class="cmt" data-q="${q.id}">${q.photo && Y.urlPhoto ? `<img class="av av-photo" src="${esc(Y.urlPhoto(q.photo))}" alt="" width="40" height="40" loading="lazy" decoding="async">` : `<span class="av" style="--h:${((q.auteur || '?').charCodeAt(0) * 37) % 360}">${esc((q.auteur || '?').charAt(0).toUpperCase())}</span>`}
            <div><b>${esc(q.auteur || t('Étudiant'))}</b> <span class="vmeta">${esc(date(q.cree_le))}</span>
              <p class="q-texte"></p>
              ${q.reponse ? `<div class="q-reponse"><b>${T('Réponse du fondateur')}</b><p></p></div>` : ''}
              <div class="q-act">
                ${admin ? `<button type="button" class="linkbtn" data-repondre>${T(q.reponse ? 'Modifier la réponse' : 'Répondre')}</button>` : ''}
                ${moi && (q.user_id === moi.id || admin) ? `<button type="button" class="linkbtn" data-suppr>${T('Supprimer')}</button>` : ''}
                ${moi && q.user_id !== moi.id && !admin ? (signales.has(q.id) ? `<span class="vmeta">${T('Signalé')}</span>` : `<button type="button" class="linkbtn" data-signaler>${T('Signaler')}</button>`) : ''}
              </div>
            </div></div>`).join('') : `<p class="empty">${T('Aucune question pour le moment. Soyez le premier à demander !')}</p>`}</div>`;
      // texte des étudiants inséré comme texte, jamais comme HTML
      (data || []).forEach(q => {
        const el = box.querySelector(`[data-q="${q.id}"]`);
        el.querySelector('.q-texte').textContent = q.texte;
        if (q.reponse) el.querySelector('.q-reponse p').textContent = q.reponse;
        const rep = el.querySelector('[data-repondre]');
        if (rep) rep.onclick = async () => {
          const r = prompt(t('Votre réponse :'), q.reponse || ''); if (r == null) return;
          const res = await sb.from('questions').update({ reponse: r.trim() || null }).eq('id', q.id);
          if (res.error) Y.toast(t('Impossible d’enregistrer la réponse.')); else dessiner();
        };
        const sig = el.querySelector('[data-signaler]');
        if (sig) sig.onclick = async () => {
          const raison = prompt(t('Pourquoi signaler ce message ? (facultatif)'), ''); if (raison == null) return;
          const res = await sb.from('signalements').insert({ question_id: q.id, raison: raison.trim().slice(0, 300) || null });
          if (res.error && res.error.code !== '23505') { Y.toast(t('Signalement impossible pour le moment.')); return; }
          Y.toast(t('Merci : le message a été signalé au fondateur.')); dessiner();
        };
        const sup = el.querySelector('[data-suppr]');
        if (sup) sup.onclick = async () => {
          if (!confirm(t('Supprimer cette question ?'))) return;
          const res = await sb.from('questions').delete().eq('id', q.id);
          if (res.error) Y.toast(t('Suppression impossible.')); else dessiner();
        };
      });
      box.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const f = e.target, texte = f.texte.value.trim(), btn = f.querySelector('button');
        if (!texte) return;
        if (!Y.compte.utilisateur()) { Y.toast(t('Connectez-vous pour poser une question.')); return; }
        btn.disabled = true;
        const res = await sb.from('questions').insert({ video_id: videoId, user_id: Y.compte.utilisateur().id, texte });
        btn.disabled = false;
        if (res.error) { Y.toast(t(res.error.code === '54000' ? 'Trop de questions envoyées : réessayez plus tard.' : 'Envoi impossible. Réessayez.'), 6000); return; }
        Y.track('com'); dessiner();
      });
    };
    dessiner();
  }
  Y.onMount('video', (root, id) => { monter(root, id); });
});
