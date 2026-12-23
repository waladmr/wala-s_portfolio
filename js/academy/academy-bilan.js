window.YABilan = function (O) {
  const { M, t, el, bouton, avatar, erreur, toast, tableur, heure, libelleJour } = O, LETTRES = ['A', 'B', 'C', 'D'];
  const duree = s => (s < 60 ? '< 1 min' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0'));
  const choixDe = (q, u) => (Object.prototype.hasOwnProperty.call(q.r, u) ? q.r[u] : null);
  const texte = (q, i) => (i == null ? '' : q.o[i] || LETTRES[i]);
  const intitule = (q, i) => q.t || t('Question') + ' ' + (i + 1);
  function compte(b, u) {
    const notees = b.questions.filter(q => q.b != null);
    return { rep: b.questions.filter(q => choixDe(q, u) != null).length, justes: notees.filter(q => choixDe(q, u) === q.b).length, notees: notees.length };
  }
  const interroge = (b, p) => b.questions.length > 0 && (p.role === 'membre' || compte(b, p.u).rep > 0);
  async function telecharger(b) {
    const n = b.questions.some(q => q.b != null), role = r => t({ hote: 'Organisateur', cohote: 'Coanimateur' }[r] || 'Participant');
    const l = [[t('Nom'), t('Rôle'), t('Arrivée'), t('Sortie'), t('Minutes de présence'), ...(n ? [t('Bonnes réponses'), t('Questions notées')] : []), ...b.questions.map(intitule)]];
    b.presents.forEach(p => { const c = compte(b, p.u), i = interroge(b, p); l.push([p.nom, role(p.role), heure(p.entree), p.sortie ? heure(p.sortie) : '', Math.round(p.secondes / 60), ...(n ? (i ? [c.justes, c.notees] : ['', '']) : []), ...b.questions.map(q => texte(q, choixDe(q, p.u)))]); });
    b.absents.forEach(x => l.push([x, t('Absent'), '', '', 0]));
    await tableur(l, 'bilan-' + String(b.debut).slice(0, 10) + '.csv');
  }
  async function ouvrir(id) {
    const { data: b, error } = await M.sb.rpc('reunion_bilan', { p_reunion: id }); if (error) throw error;
    const d = el('dialog', 'msg-dialogue msg-bilan'), h = el('header'), ti = el('h2', null, b.cours || b.groupe || t('Réunion')), z = el('div', 'msg-bilan-corps'); ti.dir = 'auto'; d.setAttribute('aria-label', t('Bilan du cours'));
    const x = bouton('msg-btn-ic', t('Fermer'), 'x'); x.addEventListener('click', () => d.close()); h.appendChild(ti); h.appendChild(x); d.appendChild(h); d.appendChild(z);
    z.appendChild(el('p', 'msg-bilan-date', libelleJour(b.debut) + ' · ' + heure(b.debut) + (b.fin ? ' – ' + heure(b.fin) + ' · ' + duree((new Date(b.fin) - new Date(b.debut)) / 1000) : '')));
    const dl = el('button', 'btn btn--ghost btn--sm', t('Télécharger')); dl.type = 'button'; dl.addEventListener('click', async () => { dl.disabled = true; try { await telecharger(b); } catch (e) { toast(erreur(e)); } dl.disabled = false; });
    z.appendChild(el('h3', null, t('Présents') + ' (' + b.presents.length + ')')); const ul = el('ul', 'msg-bilan-gens');
    b.presents.forEach(p => {
      const li = el('li'), q = el('span', 'msg-bilan-qui'), n = el('b', null, p.nom), c = compte(b, p.u); n.dir = 'auto'; q.appendChild(n);
      q.appendChild(el('small', null, [p.role === 'membre' ? '' : t(p.role === 'hote' ? 'Organisateur' : 'Coanimateur'), duree(p.secondes), heure(p.entree) + (p.sortie ? ' – ' + heure(p.sortie) : '')].filter(Boolean).join(' · ')));
      li.appendChild(avatar(p.nom, ((M.membres.get(b.conversation) || new Map()).get(p.u) || {}).photo)); li.appendChild(q);
      if (interroge(b, p)) { const s = el('span', 'msg-bilan-note'); s.appendChild(el('strong', null, c.notees ? c.justes + ' / ' + c.notees : c.rep + ' / ' + b.questions.length)); s.appendChild(el('small', null, t(c.notees ? 'bonnes réponses' : 'réponses'))); li.appendChild(s); }
      ul.appendChild(li);
    }); z.appendChild(ul);
    if (b.absents.length) { z.appendChild(el('h3', null, t('Absents') + ' (' + b.absents.length + ')')); const p = el('p', 'msg-bilan-absents', b.absents.join(', ')); p.dir = 'auto'; z.appendChild(p); }
    if (b.questions.length) {
      z.appendChild(el('h3', null, t('Questions') + ' (' + b.questions.length + ')'));
      b.questions.forEach((q, i) => {
        const s = el('section', 'msg-bilan-question'), n = el('h4', null, intitule(q, i)), nom = u => (b.presents.find(p => p.u === u) || {}).nom, r = Object.keys(q.r).filter(nom); n.dir = 'auto'; s.appendChild(n);
        q.o.forEach((o, k) => {
          const qui = r.filter(u => q.r[u] === k), op = el('div', 'msg-question-op' + (q.b === k ? ' bonne' : '')); op.style.setProperty('--part', (r.length ? qui.length / r.length * 100 : 0) + '%'); if (o) op.appendChild(el('i', null, LETTRES[k]));
          const tx = el('span', null, o || LETTRES[k]); tx.dir = 'auto'; op.appendChild(tx); op.appendChild(el('strong', null, (q.b === k ? '✓ ' : '') + qui.length)); if (qui.length) { const g = el('small', null, qui.map(nom).join(', ')); g.dir = 'auto'; op.appendChild(g); } s.appendChild(op);
        });
        const sans = b.presents.filter(p => p.role === 'membre' && choixDe(q, p.u) == null).map(p => p.nom); if (sans.length) { const p = el('p', 'msg-bilan-absents', t('Sans réponse') + ' : ' + sans.join(', ')); p.dir = 'auto'; s.appendChild(p); }
        z.appendChild(s);
      });
    }
    z.appendChild(dl); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); x.focus();
  }
  return { ouvrir };
};
