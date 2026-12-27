export default async function (hote, O, param) {
  const { Y, T, t, esc, ico, toast } = O;
  const wait = ms => new Promise(r => setTimeout(r, ms)), LET = 'ABCDEF';
  let mort = false, id = null, etat = null, recu = 0, minuteur = 0, horloge = 0, local = null, cleVue = '', envoi = false, langue = O.lang() === 'en' ? 'en' : 'fr', perdu = 0;
  const visage = (x, c) => `<div class="duel-joueur ${c}">${x ? O.photo(x, 'grand') : '<span class="jeu-photo grand duel-vide" aria-hidden="true">?</span>'}<b dir="auto">${esc(x ? x.nom : t('En attente…'))}</b>${x && x.niveau ? `<small>${T('Niveau')} ${x.niveau}</small>` : ''}</div>`;
  const stop = () => { clearTimeout(minuteur); clearInterval(horloge); };
  const quitter = async () => { const i = id; id = null; local = null; etat = null; cleVue = ''; stop(); if (i) try { await O.rpc('duel_quitter', { p_id: i }); } catch (e) {} };

  function accueil(msg) {
    stop(); id = null; local = null; etat = null; cleVue = '';
    hote.innerHTML = `<div class="duel-accueil"><div class="duel-affiche">${visage({ nom: (O.Y.compte && O.Y.compte.nom && O.Y.compte.nom()) || t('Vous'), niveau: Y.niveau().L }, 'moi')}<span class="duel-vs" aria-hidden="true">VS</span>${visage(null, 'lui')}</div>
      ${msg ? `<p class="duel-msg" role="status">${esc(msg)}</p>` : ''}
      <div class="duel-choix"><button type="button" class="btn btn--primary btn--lg" data-a="chercher">${ico('search')}${T('Trouver un adversaire')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="inviter">${ico('send')}${T('Défier un ami')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="robot">${ico('cube')}${T('S’entraîner contre le robot')}</button></div>
      <form class="duel-code"><label for="duelCode">${T('Code reçu')}</label><input id="duelCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="ABC234"><button class="btn btn--ghost">${T('Rejoindre')}</button>
        <span class="seg" role="group" aria-label="${T('Langue des questions')}">${[['fr', 'Français'], ['en', 'English']].map(([k, n]) => `<button type="button" data-l="${k}" class="${k === langue ? 'on' : ''}" aria-pressed="${k === langue}">${n}</button>`).join('')}</span></form></div><div class="duel-histoire"></div>`;
    hote.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const c = hote.querySelector('#duelCode').value.trim(); if (/^[a-z2-9]{6}$/i.test(c)) rejoindre(c); else toast(t('Le code contient 6 lettres ou chiffres.')); });
    historique();
  }
  async function historique() {
    try { const h = await O.rpc('mes_duels'), z = hote.querySelector('.duel-histoire'); if (!z || !h || !h.joues) return; z.innerHTML = `<h2>${h.gagnes} ${T(h.gagnes > 1 ? 'victoires' : 'victoire')} · ${h.joues} ${T(h.joues > 1 ? 'duels' : 'duel')}</h2><ol class="jeu-palmares">${h.derniers.map(d => `<li>${O.photo(d)}<b dir="auto">${esc(d.nom)}</b><span class="duel-res ${d.resultat}">${T({ gagne: 'Gagné', perdu: 'Perdu', nul: 'Égalité' }[d.resultat])}</span><span dir="ltr">${d.score[0]} – ${d.score[1]}</span></li>`).join('')}</ol>`; } catch (e) {}
  }
  const attendre = () => { hote.innerHTML = '<div class="jeu-attente"><span></span></div>'; };
  async function lancer(f) { attendre(); try { id = await f(); if (mort) return; perdu = 0; suivre(); } catch (e) { console.warn(e.message); if (!mort) accueil(O.erreur(e)); } }
  const rejoindre = c => lancer(() => O.rpc('duel_rejoindre', { p_code: c }));

  async function suivre() {
    clearTimeout(minuteur); if (mort || !id) return; const i = id;
    if (!envoi) try { const e = await O.rpc('duel_etat', { p_id: i }); if (mort || id !== i) return; perdu = 0; if (!envoi) recevoir(e); }
    catch (e) { if (mort || id !== i) return; if (++perdu > 12 || /YA:/.test(e.message || '')) { accueil(O.erreur(e)); return; } }
    if (id === i && etat && !['fini', 'annule'].includes(etat.phase)) minuteur = setTimeout(suivre, etat.phase === 'attente' ? 1600 : 900);
  }
  function recevoir(e) { etat = e; recu = Date.now(); dessiner(); }
  const reste = () => Math.max(0, (etat.reste || 0) - (Date.now() - recu));

  const ROBOT = { nom: t('Robot'), niveau: 50 };
  function robot() {
    const q = Y.bank().filter(b => b.q.choix && b.q.choix.length > 1 && (langueDe(b.n) === langue)).sort(() => Math.random() - .5).slice(0, 5); if (q.length < 5) return accueil(t('Pas encore assez de questions dans cette langue.'));
    local = { q: q.map(b => ({ q: b.q.q, c: b.q.choix, b: b.q.bonne, e: b.q.explication })), n: 0, s: [0, 0], moi: [], lui: [], phase: 'compte', depuis: Date.now() + 3500, robot: 0 };
    const tour = () => {
      if (mort || !local) return; const L = local, m = Date.now();
      if (L.phase !== 'question' && m >= L.depuis) { L.phase = 'question'; const juste = Math.random() < .62; L.robot = m + 4000 + Math.random() * 9000; L.rob = juste ? L.q[L.n].b : (L.q[L.n].b + 1) % L.q[L.n].c.length; }
      if (L.phase === 'question') { if (L.lui[L.n] == null && m >= L.robot) { L.lui[L.n] = L.rob; if (L.rob === L.q[L.n].b) L.s[1] += 100 + Math.floor(50 * Math.max(0, 1 - (m - L.depuis) / 20000)); } if ((L.lui[L.n] != null && L.moi[L.n] != null) || m >= L.depuis + 20000) { if (L.n === 4) L.phase = 'fini'; else { L.n++; L.phase = 'correction'; L.depuis = m + 4000; } } }
      const v = L.phase === 'correction' ? L.n - 1 : L.n;
      recevoir({ phase: L.phase, statut: L.phase === 'fini' ? 'fini' : 'encours', numero: L.n, total: 5, moi: { nom: (O.Y.compte && O.Y.compte.nom && O.Y.compte.nom()) || t('Vous'), niveau: Y.niveau().L }, lui: ROBOT, score: L.s, langue, reste: L.phase === 'question' ? L.depuis + 20000 - m : L.depuis - m, question: L.phase === 'compte' ? null : L.phase === 'correction' ? L.q[v] : { q: L.q[v].q, c: L.q[v].c },
        moi_choix: L.phase === 'correction' ? { c: L.moi[v] } : L.moi[v], lui_choix: { c: L.lui[v] }, lui_repondu: L.lui[v] != null, resultat: L.s[0] === L.s[1] ? 'nul' : L.s[0] > L.s[1] ? 'gagne' : 'perdu', bilan: L.q.map((x, i) => ({ ...x, moi: L.moi[i], lui: L.lui[i] })) });
      if (L.phase !== 'fini') minuteur = setTimeout(tour, 200);
    };
    tour();
  }
  const langueDe = n => { const v = n.video && Y.vid(n.video), p = v && Y.A.playlists.find(x => x.id === v.playlist); return v && /\(English\)/i.test(v.titre) ? 'en' : (p && p.langue) || 'fr'; };
  async function repondre(c) {
    if (!etat || etat.phase !== 'question' || etat.moi_choix != null || envoi) return;
    if (local) { const L = local; if (L.moi[L.n] == null) { L.moi[L.n] = c; if (c === L.q[L.n].b) L.s[0] += 100 + Math.floor(50 * Math.max(0, 1 - (Date.now() - L.depuis) / 20000)); } etat.moi_choix = c; dessiner(); return; }
    const n = etat.numero, i = id; envoi = true; etat.moi_choix = c; dessiner();
    for (let k = 0; k < 3; k++) { try { const e = await O.rpc('duel_repondre', { p_id: i, p_numero: n, p_choix: c }); if (!mort && id === i) { envoi = false; recevoir(e); } break; } catch (e) { if (k === 2) toast(O.erreur(e)); else await wait(500); } }
    envoi = false;
  }

  function dessiner() {
    const e = etat; if (!e || mort) return; const k = [e.phase, e.numero, e.moi_choix && e.phase === 'question' ? 'r' : e.moi_choix === 0 ? 'r' : '', e.lui ? 1 : 0].join('|');
    if (k !== cleVue) { cleVue = k; page(e); }
    const s = hote.querySelectorAll('[data-score]'); if (s.length) { [0, 1].forEach(i => { if (s[i].textContent !== String(e.score[i])) { s[i].textContent = e.score[i]; s[i].classList.remove('bond'); void s[i].offsetWidth; s[i].classList.add('bond'); } }); const m = Math.max(1, e.score[0], e.score[1], 300); hote.querySelectorAll('[data-barre]').forEach((b, i) => { b.style.transform = `scaleX(${e.score[i] / m})`; }); }
    const l = hote.querySelector('[data-lui]'); if (l) l.hidden = !(e.phase === 'question' && e.lui_repondu);
    clearInterval(horloge); if (e.phase !== 'fini' && e.phase !== 'attente') { battre(); horloge = setInterval(battre, 100); }
  }
  function battre() { if (!etat || mort) return; const r = reste(), c = hote.querySelector('[data-compte]'); if (c) { const v = String(Math.max(1, Math.min(3, Math.ceil(r / 1000)))); if (r > 3000) c.textContent = t('Prêt ?'); else if (c.textContent !== v) { c.textContent = v; c.classList.remove('bond'); void c.offsetWidth; c.classList.add('bond'); } } const h = hote.querySelector('[data-temps]'); if (h && etat.phase === 'question') { h.style.transform = `scaleX(${r / 20000})`; h.classList.toggle('vite', r < 6000); const n = hote.querySelector('[data-sec]'); if (n) n.textContent = Math.ceil(r / 1000); } }
  const tableau = e => `<div class="duel-tableau">${visage(e.moi, 'moi')}<div class="duel-scores" dir="ltr"><b data-score>${e.score[0]}</b><span>${e.phase === 'compte' ? 'VS' : (Math.min(e.numero + 1, 5) + ' / 5')}</span><b data-score>${e.score[1]}</b></div>${visage(e.lui, 'lui')}<div class="duel-barres" aria-hidden="true"><i data-barre></i><i data-barre></i></div></div>`;
  function page(e) {
    if (e.phase === 'annule') return accueil(t('Ce duel a été annulé.'));
    if (e.phase === 'attente') {
      hote.innerHTML = `<div class="duel-accueil"><div class="duel-affiche cherche">${visage(e.moi, 'moi')}<span class="duel-vs" aria-hidden="true">VS</span>${visage(null, 'lui')}</div><p class="duel-codeaff"><span>${T('Code du duel')}</span><b dir="ltr">${esc(e.code)}</b></p><div class="duel-choix"><button type="button" class="btn btn--primary btn--lg" data-a="partager">${ico('send')}${T('Envoyer le lien')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="annuler">${T('Annuler')}</button></div></div>`; return;
    }
    if (e.phase === 'compte') { hote.innerHTML = tableau(e) + '<div class="duel-compte" data-compte aria-live="assertive"></div>'; return; }
    if (e.phase === 'fini') return fin(e);
    const corr = e.phase === 'correction', q = e.question, mien = corr ? (e.moi_choix || {}).c : e.moi_choix, sien = corr ? (e.lui_choix || {}).c : null;
    hote.innerHTML = `${tableau(corr ? { ...e, numero: e.numero - 1 } : e)}<div class="duel-question"><div class="duel-temps"><i data-temps></i></div>${corr ? '' : `<span class="duel-sec" data-sec></span>`}<h2 lang="${esc(e.langue || 'fr')}" dir="auto">${esc(q.q)}</h2>
      <div class="duel-reponses" lang="${esc(e.langue || 'fr')}">${q.c.map((x, i) => { const c = corr ? (i === q.b ? 'juste' : i === mien || i === sien ? 'faux' : 'reste') : i === mien ? 'choisie' : ''; return `<button type="button" data-c="${i}" class="${c}" ${corr || mien != null ? 'disabled' : ''}><i>${LET[i]}</i><span dir="auto">${esc(x)}</span>${corr ? `<em>${i === mien ? `<small class="moi">${T('Vous')}</small>` : ''}${i === sien ? `<small class="lui" dir="auto">${esc(e.lui.nom.split(' ')[0])}</small>` : ''}</em>` : ''}</button>`; }).join('')}</div>
      <p class="duel-pied" aria-live="polite">${corr ? (q.e ? `<span dir="auto">${esc(q.e)}</span>` : '') : `<span data-lui hidden>${esc(e.lui.nom.split(' ')[0])} ${T('a répondu')}</span>`}</p></div>`;
  }
  function fin(e) {
    stop(); const g = e.resultat, xp = local ? '' : g === 'gagne' ? '+40 XP' : e.forfait ? '' : '+10 XP';
    hote.innerHTML = `<div class="duel-fin ${g}"><h2>${T(g === 'gagne' ? 'Victoire !' : g === 'nul' ? 'Égalité' : 'Défaite')}</h2>${e.forfait ? `<p>${T(g === 'gagne' ? 'Votre adversaire a quitté le duel.' : 'Vous avez quitté le duel.')}</p>` : ''}${tableau({ ...e, numero: 4 })}${xp ? `<p class="duel-xp">${xp}</p>` : ''}
      <div class="jeu-boutons"><button type="button" class="btn btn--primary btn--lg" data-a="${local ? 'robot' : 'chercher'}">${ico('rotate')}${T('Nouveau duel')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="accueil">${T('Retour')}</button></div></div>
      ${e.bilan && e.bilan.length ? `<h2>${T('Les questions')}</h2><ol class="duel-bilan" lang="${esc(e.langue || 'fr')}">${e.bilan.map(q => `<li class="${q.moi === q.b ? 'ok' : 'ko'}"><b dir="auto">${esc(q.q)}</b><span dir="auto">${ico('check')}${esc(q.c[q.b])}</span>${q.moi != null && q.moi !== q.b ? `<span class="faux" dir="auto">${ico('x')}${esc(q.c[q.moi])}</span>` : ''}${q.e ? `<p dir="auto">${esc(q.e)}</p>` : ''}</li>`).join('')}</ol>` : ''}`;
    dessinerScores(e); id = null; if (!local) { Y.checkBadges(); } local = null;
  }
  const dessinerScores = e => { const m = Math.max(1, e.score[0], e.score[1]); hote.querySelectorAll('[data-barre]').forEach((b, i) => { b.style.transform = `scaleX(${e.score[i] / m})`; }); };
  const envoyerLien = e => O.partager(t('Je te défie en mécanique sur Yousfi Academy !') + ' ' + t('Code') + ' : ' + e.code, O.lien('duel-' + e.code));
  hote.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.c != null) return repondre(+b.dataset.c);
    if (b.dataset.l) { langue = b.dataset.l; hote.querySelectorAll('[data-l]').forEach(x => { const on = x.dataset.l === langue; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    switch (b.dataset.a) {
      case 'chercher': return lancer(() => O.rpc('duel_chercher', { p_langue: langue }));
      case 'inviter': return lancer(() => O.rpc('duel_creer', { p_langue: langue, p_ouvert: false }));
      case 'robot': stop(); cleVue = ''; return robot();
      case 'partager': return envoyerLien(etat);
      case 'annuler': await quitter(); return accueil();
      case 'accueil': return accueil();
    }
  });
  if (/^[a-z2-9]{6}$/i.test(param || '')) { history.replaceState(history.state, '', '#duel-' + param); rejoindre(param); } else accueil();
  return { detruire() { const enCours = id; mort = true; stop(); if (enCours) O.rpc('duel_quitter', { p_id: enCours }).catch(() => {}); } };
}
