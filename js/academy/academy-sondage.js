window.YASondage = function (O) {
  const { t, el, bouton, toast, nomDe, presents, moi } = O, LETTRES = ['A', 'B', 'C', 'D'];
  let S = null, carte = null, replie = false, sig = null;
  const comptes = () => S.o.map((_, i) => (S.moi ? [...S.rep.values()].filter(v => v === i).length : (S.n || [])[i] || 0));
  const reseau = () => Object.assign({ i: S.i, t: S.t, o: S.o }, S.fini ? { f: 1, n: comptes(), b: S.b } : {});
  const diffuser = () => O.envoyer({ q: S ? reseau() : null });
  let attend = null;
  function sauver(vite) {
    clearTimeout(attend); attend = null; if (!S || !S.moi || !S.neuf) return; if (!vite) { attend = setTimeout(() => sauver(true), 3000); return; }
    S.neuf = false; O.garder({ i: S.i, t: S.t, o: S.o, b: S.b, r: Object.fromEntries(S.rep) });
  }
  function fermer() { sauver(true); S = null; sig = null; if (carte) carte.remove(); carte = null; }
  function terminer() { if (!S) return; const eu = S.moi; fermer(); if (eu) O.envoyer({ q: null }); O.change(); }
  function maj() {
    if (S && !S.moi && !presents().some(m => m.user_id === S.de)) { fermer(); return; }
    if (S) dessiner();
  }
  function recevoir(uid, x, anime) {
    if ('q' in x && anime) {
      if (S && S.moi) return; const q = x.q;
      if (!q) { if (S && S.de === uid) { fermer(); O.change(); } return; }
      if (typeof q.i !== 'string' || !q.i || q.i.length > 12 || !Array.isArray(q.o) || q.o.length < 2 || q.o.length > 4) return;
      const o = q.o.map(v => String(v == null ? '' : v).slice(0, 80)), ent = v => (Number.isInteger(v) && v >= 0 && v < 100 ? v : 0), meme = S && S.i === q.i;
      if (!meme) { if (S && S.de !== uid && !S.fini) return; replie = false; if (navigator.vibrate) { try { navigator.vibrate(60); } catch (e) {} } }
      S = { i: q.i, de: uid, t: String(q.t || '').slice(0, 200), o, choix: meme ? S.choix : null, fini: !!q.f, n: Array.isArray(q.n) ? o.map((_, i) => ent(q.n[i])) : null, b: Number.isInteger(q.b) && q.b >= 0 && q.b < o.length ? q.b : null };
      if (S.fini) replie = false; dessiner();
    }
    if (x.s && S && S.moi && !S.fini && x.s.i === S.i && Number.isInteger(x.s.c) && x.s.c >= 0 && x.s.c < S.o.length) { S.rep.set(uid, x.s.c); S.neuf = true; sauver(); dessiner(); }
  }
  const ouverture = uid => (!S ? {} : S.moi ? { q: reseau() } : S.de === uid && S.choix != null && !S.fini ? { s: { i: S.i, c: S.choix } } : {});
  function repondre(i) { if (!S || S.fini) return; const premier = S.choix == null; S.choix = i; O.envoyer({ s: { i: S.i, c: i } }, S.de); if (premier) toast(t('Réponse envoyée à l’organisateur.'), 3000); if (!O.large()) replie = true; dessiner(); }
  function dessiner() {
    const n = comptes(), total = n.reduce((a, b) => a + b, 0), autres = presents().filter(m => m.user_id !== moi()).length;
    const s = JSON.stringify([S.i, S.fini, S.choix, n, autres, replie, S.moi && [...S.rep]]); if (s === sig && carte) return; sig = s;
    const foc = carte && carte.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    if (!carte) { carte = el('section', 'msg-question'); carte.setAttribute('aria-label', t('Question')); document.body.appendChild(carte); }
    carte.textContent = ''; carte.classList.toggle('replie', replie);
    const h = el('header'), ti = el('b', null, S.t || t('Question')); ti.dir = 'auto'; h.appendChild(ti);
    if (replie) h.appendChild(el('em', null, S.moi ? total + ' / ' + autres : S.choix != null ? LETTRES[S.choix] : '?'));
    const pl = bouton('msg-btn-ic', t(replie ? 'Agrandir la question' : 'Réduire la question'), replie ? 'agrandir' : 'reduire'); pl.dataset.k = 'pl'; pl.setAttribute('aria-expanded', String(!replie)); pl.addEventListener('click', () => { replie = !replie; dessiner(); }); h.appendChild(pl);
    const x = bouton('msg-btn-ic', t('Fermer la question'), 'x'); x.dataset.k = 'x'; x.addEventListener('click', terminer); h.appendChild(x); carte.appendChild(h);
    if (replie) return;
    const z = el('div', 'msg-question-rep'), barres = S.moi || S.fini;
    S.o.forEach((o, i) => {
      const b = el(barres ? 'div' : 'button', 'msg-question-op' + (S.choix === i ? ' choisi' : '') + (S.b === i && barres ? ' bonne' : '')), l = el('i', null, LETTRES[i]); if (o) b.appendChild(l);
      const tx = el('span', null, o || LETTRES[i]); tx.dir = 'auto'; b.appendChild(tx);
      if (barres) {
        b.style.setProperty('--part', (total ? n[i] / total * 100 : 0) + '%'); b.appendChild(el('strong', null, (S.b === i ? '✓ ' : '') + n[i]));
        if (S.moi && n[i]) { const q = el('small', null, [...S.rep].filter(v => v[1] === i).map(v => nomDe(v[0])).join(', ')); q.dir = 'auto'; b.appendChild(q); }
      } else { b.type = 'button'; b.dataset.k = 'o' + i; b.setAttribute('aria-pressed', String(S.choix === i)); b.addEventListener('click', () => repondre(i)); }
      z.appendChild(b);
    }); carte.appendChild(z);
    if (S.moi) {
      const p = el('footer'); p.appendChild(el('span', null, total + ' / ' + autres + ' ' + t(total > 1 ? 'réponses' : 'réponse')));
      const b = el('button', 'btn btn--primary', t(S.fini ? 'Nouvelle question' : 'Montrer les réponses à tous')); b.type = 'button'; b.dataset.k = 'fin';
      b.addEventListener('click', () => { if (S.fini) { terminer(); creer(); } else { S.fini = true; S.neuf = true; sauver(true); diffuser(); dessiner(); } }); p.appendChild(b); carte.appendChild(p);
    }
    if (foc) { const f = carte.querySelector('[data-k="' + foc + '"]'); if (f) f.focus({ preventScroll: true }); }
  }
  function creer() {
    if (S && S.moi) { replie = false; dessiner(); return; } if (S && !S.fini) { toast(t('Une question est déjà en cours.')); return; }
    if (presents().length < 2) { toast(t('Personne d’autre dans la réunion.')); return; }
    const d = el('dialog', 'msg-dialogue msg-question-creer'), f = el('form'); d.setAttribute('aria-label', t('Poser une question')); f.appendChild(el('h2', null, t('Poser une question')));
    const champ = (n, x) => { const l = el('label', 'msg-champ'); l.appendChild(el('span', null, t(n))); l.appendChild(x); f.appendChild(l); return x; };
    const q = champ('Question', el('input')); q.maxLength = 200; q.dir = 'auto';
    const vite = el('div', 'msg-question-vite'), reps = el('div', 'msg-question-champs'), ch = LETTRES.map(l => { const la = el('label'), i = el('input'); la.appendChild(el('i', null, l)); i.maxLength = 80; i.dir = 'auto'; i.setAttribute('aria-label', t('Réponse') + ' ' + l); la.appendChild(i); reps.appendChild(la); return i; });
    [['A, B, C, D', []], [t('Vrai / Faux'), [t('Vrai'), t('Faux')]], [t('Oui / Non'), [t('Oui'), t('Non')]]].forEach(([n, v]) => { const b = el('button', 'msg-reu-mini', n); b.type = 'button'; b.addEventListener('click', () => ch.forEach((c, i) => { c.value = v[i] || ''; })); vite.appendChild(b); });
    f.appendChild(vite); f.appendChild(reps);
    const bo = champ('Bonne réponse', el('select')); [[-1, t('Aucune')], ...LETTRES.map((l, i) => [i, l])].forEach(([v, n]) => { const o = el('option', null, n); o.value = v; bo.appendChild(o); });
    const er = el('p', 'msg-erreur'); er.setAttribute('role', 'alert'); er.hidden = true; f.appendChild(er);
    const act = el('div', 'msg-dialogue-act'), an = el('button', 'btn btn--ghost', t('Annuler')), ok = el('button', 'btn btn--primary', t('Envoyer')); an.type = 'button'; ok.type = 'submit'; an.addEventListener('click', () => d.close()); act.appendChild(an); act.appendChild(ok); f.appendChild(act);
    f.addEventListener('submit', e => {
      e.preventDefault(); const v = ch.map(c => c.value.trim()), pl = v.map((x, i) => (x ? i : -1)).filter(i => i >= 0), ko = m => { er.textContent = t(m); er.hidden = false; }; let b = Number(bo.value);
      if (pl.length === 1) return ko('Écrivez au moins 2 réponses, ou laissez tout vide.'); if (pl.length && b >= 0) { b = pl.indexOf(b); if (b < 0) return ko('La bonne réponse choisie est vide.'); }
      if (!O.ouvert()) { d.close(); return; }
      S = { i: Math.random().toString(36).slice(2, 10), moi: true, t: q.value.trim(), o: pl.length ? pl.map(i => v[i]) : ['', '', '', ''], b: b >= 0 ? b : null, rep: new Map(), fini: false }; replie = false; d.close(); diffuser(); dessiner(); O.change();
    });
    d.appendChild(f); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal(); q.focus();
  }
  return { creer, recevoir, ouverture, maj, fermer, actif: () => !!(S && S.moi) };
};
