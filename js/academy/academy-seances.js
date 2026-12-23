window.YASeances = function (O) {
  const { M, t, el, bouton, svg, erreur, toast, loc, conv, nomConv } = O;
  let S = new Map(), pret = false, charge = null;
  const peut = c => !!c && c.type === 'groupe' && ['proprietaire', 'admin'].includes(c.role);
  const fin = s => Date.parse(s.debut) + s.duree * 60000;
  const quand = (d, court) => { const x = new Date(d); return x.toLocaleDateString(loc(), { weekday: court ? 'short' : 'long', day: 'numeric', month: court ? 'short' : 'long' }) + ' · ' + x.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); };
  const info = m => { if (m.type !== 'appel') return null; try { const o = JSON.parse(m.contenu || '{}'); return o.a === 'seance' ? o : null; } catch (e) { return null; } };
  const GENRES = { prevue: 'Cours programmé', modifiee: 'Cours modifié', annulee: 'Cours annulé', rappel: 'Le cours commence bientôt' };
  const texte = o => '📅 ' + t(GENRES[o.e] || GENRES.prevue) + ' : ' + String(o.t || '') + ' · ' + quand(o.d, true);
  async function charger() {
    if (!M.sb || !M.moi) return;
    const { data, error } = await M.sb.from('seances').select('*').gt('debut', new Date(Date.now() - 6 * 36e5).toISOString()).order('debut', { ascending: true }).limit(100);
    if (error || !M.moi) return; S = new Map((data || []).map(s => [s.id, s])); pret = true; montrer();
  }
  const actualiser = () => { clearTimeout(charge); charge = setTimeout(() => charger().catch(() => {}), 250); };
  const aVenir = cid => [...S.values()].filter(s => s.etat === 'prevue' && fin(s) > Date.now() && (!cid || s.conversation_id === cid)).sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut));
  function rejoindre(s, c, cls) {
    if (!c || s.etat !== 'prevue' || fin(s) < Date.now()) return null; const tot = Date.now() > Date.parse(s.debut) - 6e5, ouverte = O.reunionDe(c.id);
    if (!ouverte && !(tot && peut(c))) return tot ? el('em', 'msg-seance-attente', t('En attente de l’organisateur')) : null;
    if (!tot) return null; const b = el('button', cls, t(ouverte ? 'Rejoindre' : 'Commencer')); b.type = 'button'; b.addEventListener('click', () => O.ouvrirReunion(c)); return b;
  }
  function noeud(o, m, c) {
    const b = el('div', 'msg-seance'), s = S.get(o.i); b.dataset.seance = o.i; b.__o = [o, m, c];
    const actuel = s && o.e !== 'annulee' ? s : null, annule = o.e === 'annulee' || (s && s.etat === 'annulee');
    b.classList.toggle('annule', !!annule); b.appendChild(svg('calendrier'));
    const x = el('div'); x.appendChild(el('small', null, t(annule ? GENRES.annulee : GENRES[o.e] || GENRES.prevue))); const n = el('b', null, actuel ? actuel.titre : String(o.t || '')); n.dir = 'auto'; x.appendChild(n);
    x.appendChild(el('span', null, quand(actuel ? actuel.debut : o.d) + ' · ' + (actuel ? actuel.duree : o.m) + ' min')); b.appendChild(x);
    if (actuel && !annule) { const j = rejoindre(actuel, c, 'btn btn--primary'); if (j) b.appendChild(j); } return b;
  }
  function accueil() {
    const z = document.getElementById('directAccueil'); if (!z) return; const l = M.moi && pret ? aVenir().slice(0, 4) : [];
    const etat = JSON.stringify(l.map(s => [s.id, s.debut, s.titre, s.duree, Date.now() > Date.parse(s.debut) - 6e5, !!O.reunionDe(s.conversation_id), !!conv(s.conversation_id)])) + document.documentElement.lang; if (z.dataset.etat === etat) return; z.dataset.etat = etat;
    z.textContent = ''; z.hidden = !l.length; if (!l.length) return;
    z.appendChild(el('h2', null, t('Prochains cours en direct'))); const ul = el('ul');
    l.forEach(s => {
      const c = conv(s.conversation_id), li = el('li'); li.appendChild(svg('calendrier')); const x = el('a'); x.href = '#messages-' + s.conversation_id; const n = el('b', null, s.titre); n.dir = 'auto'; x.appendChild(n); x.appendChild(el('span', null, quand(s.debut) + ' · ' + s.duree + ' min' + (c ? ' · ' + nomConv(c) : ''))); li.appendChild(x);
      const j = rejoindre(s, c, 'btn btn--primary'); if (j) li.appendChild(j); ul.appendChild(li);
    }); z.appendChild(ul);
  }
  function montrer() { accueil(); document.querySelectorAll('.msg-seance[data-seance]').forEach(b => { if (b.__o) b.replaceWith(noeud(...b.__o)); }); document.querySelectorAll('dialog.msg-seances').forEach(d => d.__maj && d.__maj()); }
  function dialogue(c) {
    const d = el('dialog', 'msg-dialogue msg-seances'); d.setAttribute('aria-label', t('Cours programmés')); d.addEventListener('close', () => d.remove());
    const corps = el('div'); let edite = null, formulaire = false;
    const deux = n => String(n).padStart(2, '0'), jour = x => x.getFullYear() + '-' + deux(x.getMonth() + 1) + '-' + deux(x.getDate());
    const liste = () => {
      corps.textContent = ''; const h = el('header', 'msg-infos-tete'); h.appendChild(el('h2', null, t('Cours programmés'))); const x = bouton('msg-btn-ic', t('Fermer'), 'x'); x.addEventListener('click', () => d.close()); h.appendChild(x); corps.appendChild(h);
      const l = aVenir(c.id); if (!l.length) corps.appendChild(el('p', 'msg-aide', t('Aucun cours programmé.')));
      l.forEach(s => {
        const li = el('div', 'msg-seance'); li.appendChild(svg('calendrier')); const x = el('div'), n = el('b', null, s.titre); n.dir = 'auto'; x.appendChild(n); x.appendChild(el('span', null, quand(s.debut) + ' · ' + s.duree + ' min'));
        if (peut(c)) {
          const z = el('div', 'msg-seance-act'), mo = el('button', 'msg-lien-btn', t('Modifier')), an = el('button', 'msg-lien-btn danger', t('Annuler le cours')); mo.type = an.type = 'button';
          mo.addEventListener('click', () => { edite = s; form(); });
          an.addEventListener('click', async () => { if (!window.confirm(t('Annuler ce cours ? Le groupe sera prévenu.'))) return; an.disabled = true; const { error } = await M.sb.rpc('seance_annuler', { p_id: s.id }); if (error) toast(erreur(error)); await charger(); });
          z.appendChild(mo); z.appendChild(an); x.appendChild(z);
        }
        li.appendChild(x); const j = rejoindre(s, c, 'btn btn--primary'); if (j) { j.addEventListener('click', () => d.close()); li.appendChild(j); } corps.appendChild(li);
      });
      if (peut(c)) { const b = el('button', 'btn btn--primary', t('Programmer un cours')); b.type = 'button'; b.addEventListener('click', () => { edite = null; form(); }); corps.appendChild(b); }
    };
    const form = () => {
      formulaire = true; corps.textContent = ''; const f = el('form'); f.appendChild(el('h2', null, t(edite ? 'Modifier le cours' : 'Programmer un cours')));
      const champ = (n, x) => { const la = el('label', 'msg-champ'); la.appendChild(el('span', null, t(n))); la.appendChild(x); f.appendChild(la); return x; };
      const base = edite ? new Date(edite.debut) : new Date(Date.now() + 864e5); if (!edite) base.setHours(18, 0, 0, 0);
      const ti = champ('Titre', el('input')); ti.maxLength = 120; ti.required = true; ti.value = edite ? edite.titre : '';
      const da = champ('Date', el('input')); da.type = 'date'; da.required = true; da.min = jour(new Date()); da.value = jour(base);
      const he = champ('Heure', el('input')); he.type = 'time'; he.required = true; he.value = deux(base.getHours()) + ':' + deux(base.getMinutes());
      const du = champ('Durée', el('select')); [...new Set([30, 45, 60, 90, 120, 180].concat(edite ? edite.duree : []))].sort((a, b) => a - b).forEach(n => { const o = el('option', null, n + ' min'); o.value = n; o.selected = n === (edite ? edite.duree : 60); du.appendChild(o); });
      const er = el('p', 'msg-erreur'); er.setAttribute('role', 'alert'); er.hidden = true; f.appendChild(er);
      const act = el('div', 'msg-dialogue-act'), an = el('button', 'btn btn--ghost', t('Retour')), ok = el('button', 'btn btn--primary', t(edite ? 'Enregistrer' : 'Programmer')); an.type = 'button'; ok.type = 'submit'; an.addEventListener('click', () => { formulaire = false; liste(); }); act.appendChild(an); act.appendChild(ok); f.appendChild(act);
      f.addEventListener('submit', async e => {
        e.preventDefault(); er.hidden = true; const x = new Date(da.value + 'T' + he.value), ko = m => { er.textContent = m; er.hidden = false; };
        if (!ti.value.trim() || isNaN(x)) return ko(t('Remplissez le titre, la date et l’heure.')); if (x < Date.now()) return ko(t('Choisissez une heure à venir.'));
        ok.disabled = true; const { error } = await M.sb.rpc('seance_enregistrer', { p_id: edite ? edite.id : null, p_conversation: c.id, p_titre: ti.value.trim(), p_debut: x.toISOString(), p_duree: Number(du.value) }); ok.disabled = false;
        if (error) return ko(erreur(error)); toast(t('Le groupe est prévenu. Rappel 10 minutes avant.'), 5000); formulaire = false; await charger(); liste();
      });
      corps.appendChild(f); ti.focus();
    };
    d.__maj = () => { if (!formulaire) liste(); }; d.appendChild(corps); liste(); document.body.appendChild(d); d.showModal(); charger().catch(() => {});
  }
  document.addEventListener('ya-rendu', accueil); setInterval(() => { if (!document.hidden) montrer(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) actualiser(); });
  return { charger, actualiser, info, texte, noeud, dialogue, montrer, vider: () => { S = new Map(); pret = false; accueil(); } };
};
