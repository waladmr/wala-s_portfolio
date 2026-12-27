const FORMES = ['<path d="M12 3 22 21H2z"/>', '<path d="M12 2 22 12 12 22 2 12z"/>', '<circle cx="12" cy="12" r="10"/>', '<path d="M3 3h18v18H3z"/>'];
export default async function (hote, O, param) {
  const { Y, T, t, esc, ico, toast } = O; let id = null, etat = null, recu = 0, min = 0, hor = 0, mort = false, perdu = 0, cle = '', envoi = false, tour = 0, src = null, R = { langue: O.lang() === 'en' ? 'en' : 'fr', source: '', n: 10, d: 20 };
  const forme = i => `<svg class="ql-forme" viewBox="0 0 24 24" aria-hidden="true">${FORMES[i]}</svg>`, stop = () => { clearTimeout(min); clearInterval(hor); };
  const qr = async txt => { if (!window.qrcode) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'js/vendor/qrcode-generator-2.0.4.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); const q = window.qrcode(0, 'M'); q.addData(txt); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="${T('QR code du quiz')}"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path fill="#08152B" d="${d}"/></svg>`; };
  const quitter = async () => { const i = id; id = null; etat = null; cle = ''; stop(); plein(false); if (i) try { await O.rpc('quiz_direct_quitter', { p_id: i }); } catch (e) {} };
  const plein = on => { try { if (on && hote.requestFullscreen) hote.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {} };
  async function accueil(msg) {
    stop(); id = null; etat = null; cle = '';
    hote.innerHTML = `<div class="ql-accueil"><form class="ql-entrer duel-code"><h2>${T('Entrez le code affiché à l’écran')}</h2><input id="qlCode" aria-label="${T('Code du quiz')}" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="ABC234"><button class="btn btn--primary btn--lg">${T('Jouer')}</button></form>${msg ? `<p class="duel-msg" role="status">${esc(msg)}</p>` : ''}<div data-animer></div></div>`;
    try { if (O.moi() && !src) src = await O.rpc('quiz_direct_sources'); if (!mort && !id) reglages(); } catch (e) { console.warn(e.message); }
  }
  function reglages() {
    const z = hote.querySelector('[data-animer]'); if (!z || !src || !src.peut) return; const l = src.sources.filter(s => s.langue === R.langue), max = R.source ? (l.find(s => s.id === R.source) || {}).n || 0 : (src.langues || {})[R.langue] || 0; if (R.source && !l.some(s => s.id === R.source)) R.source = '';
    const seg = (nom, k, vals) => `<fieldset><legend>${T(nom)}</legend><div class="seg">${vals.map(([v, n]) => `<button type="button" data-r="${k}" data-val="${v}" class="${String(R[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(R[k]) === String(v)}">${n}</button>`).join('')}</div></fieldset>`;
    z.innerHTML = `<section class="ql-animer"><h2>${T('Animer un quiz')}</h2>${seg('Langue des questions', 'langue', [['fr', 'Français'], ['en', 'English']])}<label>${T('Questions tirées de')}<select data-source><option value="">${T('Toutes les formations')}</option>${l.map(s => `<option value="${esc(s.id)}" ${s.id === R.source ? 'selected' : ''}>${esc(t(s.titre))}</option>`).join('')}</select></label>${seg('Nombre de questions', 'n', [5, 10, 15, 20].filter(v => v === 5 || v <= max).map(v => [v, v]))}${seg('Temps par question', 'd', [10, 20, 30, 60].map(v => [v, v + ' s']))}<button type="button" class="btn btn--primary btn--lg" data-a="creer">${ico('play')}${T('Ouvrir la salle')}</button></section>`;
  }
  async function lancer(f) { hote.innerHTML = '<div class="jeu-attente"><span></span></div>'; try { id = await f(); if (mort) return; perdu = 0; suivre(); } catch (e) { if (!mort) accueil(O.erreur(e)); } }
  async function suivre() {
    clearTimeout(min); if (mort || !id) return; const i = id, n = ++tour;
    if (!envoi) try { const e = await O.rpc('quiz_direct_etat', { p_id: i }); if (mort || id !== i || n !== tour) return; perdu = 0; if (!envoi) recevoir(e); } catch (e) { if (mort || id !== i) return; if (++perdu > 15 || /YA:/.test(e.message || '')) return accueil(O.erreur(e)); }
    if (id === i && etat && !['fini', 'annule'].includes(etat.phase)) { const e = etat, attend = e.phase === 'question' && !e.pret && e.choix != null; min = setTimeout(suivre, e.phase === 'question' && e.pret ? Math.min(1500, Math.max(150, e.reste - (Date.now() - recu) + 60)) : e.hote ? 1000 : attend ? 1500 : e.phase === 'question' ? 3000 : 1400); }
  }
  const agir = async (nom, args) => { if (envoi) return; envoi = true; tour++; try { const e = await O.rpc(nom, { p_id: id, ...args }); envoi = false; if (!mort && id) recevoir(e); } catch (e) { envoi = false; toast(O.erreur(e)); cle = ''; } finally { envoi = false; if (id && !mort) { clearTimeout(min); min = setTimeout(suivre, 700); } } };
  function recevoir(e) {
    etat = e; recu = Date.now(); if (e.phase === 'annule') { plein(false); return accueil(t('Le quiz a été arrêté.')); }
    const k = [e.phase, e.numero, e.pret ? 1 : 0, e.choix == null ? '' : e.choix].join('|'); if (k !== cle) { cle = k; page(e); }
    const z = s => hote.querySelector(s), nb = z('[data-nb]'); if (nb) nb.textContent = e.nombre; const rp = z('[data-rp]'); if (rp) rp.textContent = recues(e); const go = z('[data-go]'); if (go) go.disabled = !e.nombre;
    const j = z('.ql-joueurs'); if (j && e.joueurs && +j.dataset.n !== e.joueurs.length) { j.dataset.n = e.joueurs.length; j.innerHTML = e.joueurs.map(x => `<li>${O.photo(x)}<b dir="auto">${esc(x.nom)}</b></li>`).join(''); }
    clearInterval(hor); if (e.phase === 'question') { battre(); hor = setInterval(battre, 100); }
  }
  function battre() { if (!etat) return; const r = Math.max(0, etat.reste - (Date.now() - recu)), b = hote.querySelector('[data-temps]'), s = hote.querySelector('[data-sec]'); if (s) s.textContent = Math.ceil(r / 1000); if (b) { b.style.transform = `scaleX(${etat.pret ? 1 : r / (etat.duree * 1000)})`; b.classList.toggle('vite', !etat.pret && r < 5000); } }
  const podium = p => { const o = [1, 0, 2].filter(i => p[i]); return `<div class="ql-podium">${o.map(i => `<div class="p${i + 1}">${O.photo(p[i], 'grand')}<b dir="auto">${esc(p[i].nom)}</b><span dir="ltr">${p[i].score}</span><i>${i + 1}</i></div>`).join('')}</div>`; };
  const recues = e => { const n = e.repondu ?? (e.votes || []).reduce((a, b) => a + b, 0); return n + ' / ' + e.nombre; };
  const barre = e => `<div class="ql-barre"><span>${Math.min(e.numero + 1, e.total)} / ${e.total}</span>${e.hote ? `<span>${T('Réponses')} <b data-rp dir="ltr">${recues(e)}</b></span>` : `<span dir="ltr"><b>${e.score}</b> pts</span>`}<span class="ql-sec" data-sec role="timer"></span></div>`;
  function page(e) {
    const q = e.question, lg = `lang="${esc(e.langue)}"`; hote.classList.toggle('ql-scene', !!e.hote);
    if (e.phase === 'salle') {
      if (e.hote) { const u = O.lien('quizlive-' + e.code); hote.innerHTML = `<div class="ql-salle"><div class="ql-qr"></div><div class="ql-infos"><p class="duel-codeaff"><span>${T('Code du quiz')}</span><b dir="ltr">${esc(e.code)}</b></p>${e.titre ? `<p dir="auto">${esc(t(e.titre))}</p>` : ''}<p class="ql-nb"><b data-nb>${e.nombre}</b> ${T('joueurs')}</p><div class="duel-choix"><button type="button" class="btn btn--primary btn--lg" data-a="suivant" data-go disabled>${ico('play')}${T('Commencer')}</button><button type="button" class="btn btn--ghost" data-a="plein">${ico('external')}${T('Plein écran')}</button><button type="button" class="btn btn--ghost" data-a="partager">${ico('send')}${T('Envoyer le lien')}</button><button type="button" class="btn btn--ghost" data-a="quitter">${T('Annuler')}</button></div></div></div><ul class="ql-joueurs" data-n="-1"></ul>`; qr(u).then(s => { const z = hote.querySelector('.ql-qr'); if (z) z.innerHTML = s; }).catch(() => {}); }
      else hote.innerHTML = `<div class="ql-pret"><h2>${T('Vous êtes dans la salle !')}</h2><p class="ql-nb"><b data-nb>${e.nombre}</b> ${T('joueurs')}</p><p>${T('Regardez le grand écran, le quiz va commencer.')}</p><button type="button" class="btn btn--ghost" data-a="quitter">${T('Quitter')}</button></div>`; return;
    }
    if (e.phase === 'question' && e.pret) { hote.innerHTML = `${barre(e)}<div class="ql-lire"><h2 ${lg} dir="auto">${esc(q.q)}</h2><span class="ql-gros" data-sec aria-hidden="true"></span></div>`; hote.querySelector('.ql-barre .ql-sec').remove(); return; }
    if (e.phase === 'question') {
      if (!e.hote && e.choix != null) { hote.innerHTML = `${barre(e)}<div class="ql-pret c${e.choix}">${forme(e.choix)}<h2>${T('Réponse envoyée')}</h2></div>`; return; }
      hote.innerHTML = `${barre(e)}<div class="duel-temps"><i data-temps></i></div><h2 class="ql-q" ${lg} dir="auto">${esc(q.q)}</h2><div class="ql-choix" ${lg}>${q.c.map((x, i) => `<${e.hote ? 'div' : 'button type="button"'} class="c${i}" data-c="${i}">${forme(i)}<span dir="auto">${esc(x)}</span></${e.hote ? 'div' : 'button'}>`).join('')}</div>${e.hote ? `<div class="jeu-boutons"><button type="button" class="btn btn--ghost" data-a="suivant">${T('Terminer la question')}</button></div>` : ''}`; return;
    }
    if (e.phase === 'correction') {
      const ok = e.choix === q.b, mx = Math.max(1, ...(e.votes || [1]));
      if (e.hote) hote.innerHTML = `${barre(e)}<h2 class="ql-q" ${lg} dir="auto">${esc(q.q)}</h2><div class="ql-choix" ${lg}>${q.c.map((x, i) => `<div class="c${i} ${i === q.b ? 'juste' : 'pale'}">${forme(i)}<span dir="auto">${esc(x)}</span><em style="--v:${e.votes[i] / mx}">${e.votes[i]}</em></div>`).join('')}</div>${q.e ? `<p class="ql-exp" ${lg} dir="auto">${esc(q.e)}</p>` : ''}<div class="ql-suite"><ol class="jeu-palmares">${(e.premiers || []).map((x, i) => `<li><i>${i + 1}</i>${O.photo(x)}<b dir="auto">${esc(x.nom)}</b><span>${x.score}</span></li>`).join('')}</ol><button type="button" class="btn btn--primary btn--lg" data-a="suivant">${T(e.numero >= e.total - 1 ? 'Voir le podium' : 'Question suivante')}</button></div>`;
      else hote.innerHTML = `${barre(e)}<div class="ql-pret ${ok ? 'oui' : 'non'}">${ico(ok ? 'check' : 'x')}<h2>${T(ok ? 'Bonne réponse !' : e.choix == null ? 'Temps écoulé' : 'Raté')}</h2>${ok ? `<p class="ql-pts" dir="ltr">+${e.points}</p>` : `<p ${lg} dir="auto">${esc(q.c[q.b])}</p>`}<p>${T('Votre place')} : <b>${e.rang}</b> / ${e.nombre}</p>${ok && e.serie > 1 ? `<p>${ico('flame')}${e.serie} ${T('bonnes réponses d’affilée')}</p>` : ''}</div>`; const s = hote.querySelector('.ql-barre .ql-sec'); if (s) s.remove(); return;
    }
    stop(); const p = e.premiers || [], xp = e.hote || !e.score && !e.numero ? 0 : 10 + (e.nombre >= 3 ? [0, 30, 20, 10][e.rang] || 0 : 0);
    hote.innerHTML = `<div class="duel-fin gagne"><h2>${T(!e.hote && e.rang <= 3 ? 'Sur le podium !' : 'Quiz terminé')}</h2>${podium(p)}${e.hote ? '' : `<p>${T('Votre place')} : <b>${e.rang}</b> / ${e.nombre} · <span dir="ltr">${e.score} pts</span></p>${xp ? `<p class="duel-xp">+${xp} XP</p>` : ''}`}<ol class="jeu-palmares">${p.slice(3).map((x, i) => `<li class="${x.moi ? 'moi' : ''}"><i>${i + 4}</i>${O.photo(x)}<b dir="auto">${esc(x.nom)}</b><span>${x.score}</span></li>`).join('')}</ol><div class="jeu-boutons"><button type="button" class="btn btn--primary btn--lg" data-a="accueil">${T(e.hote ? 'Nouveau quiz' : 'Retour')}</button></div></div>`; id = null; if (!e.hote) Y.checkBadges();
  }
  hote.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.c != null) { if (etat && etat.phase === 'question' && etat.choix == null) { const c = +b.dataset.c, n = etat.numero; etat.choix = c; cle = [etat.phase, n, 0, c].join('|'); page(etat); battre(); agir('quiz_direct_repondre', { p_numero: n, p_choix: c }); } return; }
    if (b.dataset.r) { R[b.dataset.r] = /^\d+$/.test(b.dataset.val) ? +b.dataset.val : b.dataset.val; return reglages(); }
    switch (b.dataset.a) {
      case 'creer': return lancer(() => O.rpc('quiz_direct_creer', { p_langue: R.langue, p_source: R.source, p_nombre: R.n, p_duree: R.d })); case 'suivant': return agir('quiz_direct_suivant', { p_numero: etat.numero }); case 'plein': return plein(!document.fullscreenElement);
      case 'partager': return O.partager(t('Rejoins le quiz en direct sur Yousfi Academy !') + ' ' + t('Code') + ' : ' + etat.code, O.lien('quizlive-' + etat.code)); case 'quitter': await quitter(); return accueil(); case 'accueil': plein(false); hote.classList.remove('ql-scene'); return accueil();
    }
  });
  hote.addEventListener('change', e => { if (e.target.matches('[data-source]')) { R.source = e.target.value; reglages(); } });
  hote.addEventListener('submit', e => { e.preventDefault(); const c = e.target.querySelector('input').value.trim(); if (c.length === 6) lancer(() => O.rpc('quiz_direct_rejoindre', { p_code: c })); });
  if (/^[a-z2-9]{6}$/i.test(param || '')) lancer(() => O.rpc('quiz_direct_rejoindre', { p_code: param })); else accueil();
  return { detruire() { const e = etat, i = id; mort = true; stop(); plein(false); if (i && e && e.phase === 'salle' && !e.hote) O.rpc('quiz_direct_quitter', { p_id: i }).catch(() => {}); } };
}
