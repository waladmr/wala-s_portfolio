const POSTES = {
  pompe: ['La pompe', 'Le circuit de refroidissement est vide. Réglez le variateur sur la bonne puissance.', 'Puissance de la pompe', 'kW'],
  engrenage: ['Le réducteur', 'Le convoyeur refuse de partir tant que sa vitesse n’est pas connue.', 'Vitesse de sortie', 'tr/min'],
  poutre: ['Le pont roulant', 'Le capteur de l’appui B est en panne. Donnez-lui la bonne valeur.', 'Réaction à l’appui B', 'kN'],
  vis: ['La fixation', 'Une vis a cédé. Choisissez la plus petite qui tient la charge.', 'Diamètre de la vis', 'M'],
  presse: ['La presse', 'La presse attend sa consigne de force.', 'Force du grand piston', 'N'],
  demarrage: ['Le redémarrage', 'Touchez les cinq systèmes dans le bon ordre.', '', '']
};
const ORDRE = Object.keys(POSTES), SYSTEMES = ['Lubrification', 'Refroidissement', 'Air comprimé', 'Convoyeur', 'Presse'];

export default async function (hote, O, param) {
  const { Y, T, t, esc, ico, toast } = O; let id = null, etat = null, recu = 0, min = 0, hor = 0, mort = false, perdu = 0, cle = '', suite = [], envoi = false, vuMsg = 0, sel = -1, tour = 0;
  const nf = v => Number(v).toLocaleString(O.lang() === 'ar' ? 'fr' : O.lang(), { maximumFractionDigits: 2 }), L = s => `\u2066${s}\u2069`, sys = i => t(SYSTEMES[i - 1]);
  const IND = {
    debit: v => [t('Débit de la pompe'), L(nf(v[0]) + ' L/min')], pression: v => [t('Pression à fournir'), L(v[0] + ' bar')], rendement: v => [t('Rendement'), L(v[0] + ' %')], puissance: () => [t('Formule'), L('P = Q × p ÷ (600 × η)'), 'P : kW · Q : L/min · p : bar'],
    moteur: v => [t('Vitesse du moteur'), L(nf(v[0]) + ' ' + t('tr/min'))], etage1: v => [t('Premier étage'), L(`Z1 = ${v[0]} · Z2 = ${v[1]}`)], etage2: v => [t('Deuxième étage'), L(`Z3 = ${v[0]} · Z4 = ${v[1]}`)], rapport: () => [t('Formule'), L('n = N × (Z1 × Z3) ÷ (Z2 × Z4)')],
    charge: v => [t('Charge suspendue'), L(v[0] + ' kN')], position: v => [t('Distance de la charge à l’appui A'), L(v[0] + ' m')], portee: v => [t('Distance entre A et B'), L(v[0] + ' m')], moments: () => [t('Équilibre des moments en A'), L('RB × L = F × a')],
    traction: v => [t('Effort dans la vis'), L(nf(v[0]) + ' N')], admissible: v => [t('Contrainte admissible'), L(v[0] + ' MPa')], sections: () => [t('Sections résistantes (mm²)'), L('M8 36,6 · M10 58 · M12 84,3 · M16 157 · M20 245 · M24 353')], resistance: () => [t('Formule'), L('S ≥ F ÷ σ')],
    poussee: v => [t('Force sur le petit piston'), L(v[0] + ' N')], petit: v => [t('Diamètre du petit piston'), L(v[0] + ' mm')], grand: v => [t('Diamètre du grand piston'), L(v[0] + ' mm')], pascal: () => [t('Principe de Pascal'), L('F1 ÷ S1 = F2 ÷ S2')],
    premier: v => [t('Note du chef d’atelier'), t('Démarre toujours en premier :') + ' ' + sys(v[0])], juste: v => [t('Étiquette sur l’armoire'), sys(v[0]) + ' ' + t('démarre juste avant') + ' ' + sys(v[1])], apres: v => [t('Cahier de maintenance'), sys(v[0]) + ' ' + t('démarre après') + ' ' + sys(v[1])], dernier: v => [t('Consigne de sécurité'), t('Démarre toujours en dernier :') + ' ' + sys(v[0])]
  };
  const DESSIN = {
    pompe: '<circle cx="0" cy="0" r="17"/><path d="M0-17h26v11M-17 0h-13" /><path class="tourne" d="M0 0 0-12M0 0l10 6M0 0l-10 6"/>', engrenage: '<circle cx="-9" cy="3" r="14" stroke-dasharray="4 3.3" stroke-width="5"/><circle cx="16" cy="-7" r="9" stroke-dasharray="3 2.65" stroke-width="4"/>',
    poutre: '<path d="M-34 -8h68M-28-8v24M28-8v24M6-8v12M0 4h12v11H0z"/>', vis: '<path d="M-11-18h22v9h-22zM-6-9h12v26H-6zM-6-3l12 3M-6 3l12 3M-6 9l12 3"/>', presse: '<path d="M-22 18h44M-16 18v-34h32v34M0-16v12M-9-4H9v6H-9zM-8 11H8"/>', demarrage: '<path d="M-20-15h40v32h-40z"/><circle cx="-9" cy="-3" r="4"/><circle cx="9" cy="-3" r="4"/><path d="M-9 9H9"/>'
  };
  const POS = [[90, 70], [250, 70], [410, 70], [410, 190], [250, 190], [90, 190]];
  const plan = n => `<svg class="eva-plan" viewBox="0 0 500 260" aria-hidden="true"><rect x="8" y="8" width="484" height="244" rx="10" fill="#0B1A2C" stroke="#28425F" stroke-width="2"/><path d="M90 70h320v120H90" fill="none" stroke="#1D3550" stroke-width="10"/><path d="M90 70h320v120H90" fill="none" stroke="#E2AE4F" stroke-width="4" stroke-dasharray="${[0, 160, 320, 440, 600, 760, 760][n]} 900"/>${ORDRE.map((k, i) => `<g transform="translate(${POS[i]})" class="${i < n ? 'fait' : i === n ? 'ici' : ''}"><circle r="40"/><g class="eva-ic">${DESSIN[k]}</g></g>`).join('')}</svg>`;
  const stop = () => { clearTimeout(min); clearInterval(hor); };
  const quitter = async () => { const i = id; id = null; etat = null; cle = ''; stop(); if (i) try { await O.rpc('evasion_quitter', { p_id: i }); } catch (e) {} };
  function accueil(msg) {
    stop(); id = null; etat = null; cle = '';
    hote.innerHTML = `<div class="eva-accueil"><div class="eva-affiche">${plan(0)}<div><h2>${T('L’usine s’est arrêtée')}</h2><p>${T('Trente minutes, six pannes, et chacun ne voit qu’une partie des indices. Parlez-vous.')}</p></div></div>${msg ? `<p class="duel-msg" role="status">${esc(msg)}</p>` : ''}
      <div class="duel-choix"><button type="button" class="btn btn--primary btn--lg" data-a="creer">${ico('user')}${T('Créer une équipe')}</button></div><form class="duel-code"><label for="evaCode">${T('Code reçu')}</label><input id="evaCode" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="ABC234"><button class="btn btn--ghost">${T('Rejoindre')}</button></form></div>`;
  }
  async function lancer(f) { hote.innerHTML = '<div class="jeu-attente"><span></span></div>'; try { id = await f(); if (mort) return; perdu = 0; vuMsg = 0; suivre(); } catch (e) { if (!mort) accueil(O.erreur(e)); } }
  async function suivre() {
    clearTimeout(min); if (mort || !id) return; const i = id, n = ++tour;
    if (!envoi) try { const e = await O.rpc('evasion_etat', { p_id: i }); if (mort || id !== i || n !== tour) return; perdu = 0; if (!envoi) recevoir(e); } catch (e) { if (mort || id !== i) return; if (++perdu > 12 || /YA:/.test(e.message || '')) return accueil(O.erreur(e)); }
    if (id === i && etat && ['attente', 'encours'].includes(etat.statut)) min = setTimeout(suivre, document.hidden ? 6000 : 1800);
  }
  async function agir(nom, args) { if (envoi) return null; envoi = true; tour++; try { const e = await O.rpc(nom, { p_id: id, ...args }); envoi = false; if (!mort && id) recevoir(e); return e; } catch (e) { envoi = false; toast(O.erreur(e)); return null; } finally { envoi = false; if (id && !mort) { clearTimeout(min); min = setTimeout(suivre, 1500); } } }
  const joueurs = e => `<ul class="eva-equipe">${e.joueurs.map(j => `<li class="${j.la ? '' : 'absent'}">${O.photo(j)}<b dir="auto">${esc(j.moi ? t('Vous') : j.nom)}</b></li>`).join('')}</ul>`;
  const chat = () => `<section class="eva-chat" aria-label="${T('Discussion de l’équipe')}"><div class="eva-messages" role="log" tabindex="0"></div><form data-chat><input maxlength="160" aria-label="${T('Écrire à l’équipe')}" placeholder="${T('Écrire à l’équipe')}" autocomplete="off"><button class="btn btn--primary" aria-label="${T('Envoyer')}">${ico('send')}</button></form></section>`;
  function recevoir(e) {
    etat = e; recu = Date.now(); if (e.statut === 'annule') { accueil(t('L’équipe a été dissoute par son créateur.')); return; }
    const k = [e.statut, e.etape, e.statut === 'encours' ? JSON.stringify(e.indices) : '', e.hote].join('|'); if (k !== cle) { const memeEtape = cle.split('|').slice(0, 2).join() === k.split('|').slice(0, 2).join(), saisie = memeEtape && (hote.querySelector('#evaRep') || {}).value, ecrit = (hote.querySelector('[data-chat] input') || {}).value, foc = document.activeElement && hote.contains(document.activeElement) ? document.activeElement.id || (document.activeElement.closest('[data-chat]') ? 'chat' : '') : ''; if (!memeEtape) suite = []; cle = k; page(e); vuMsg = 0; const r = hote.querySelector('#evaRep'), c = hote.querySelector('[data-chat] input'); if (r && saisie) r.value = saisie; if (c && ecrit) c.value = ecrit; if (foc === 'evaRep' && r) r.focus(); if (foc === 'chat' && c) c.focus(); }
    const z = hote.querySelector('.eva-equipe'); if (z) z.outerHTML = joueurs(e); const go = hote.querySelector('[data-a="demarrer"]'); if (go) go.innerHTML = ico('play') + T(e.joueurs.length > 1 ? 'Entrer dans l’usine' : 'Commencer seul');
    const m = hote.querySelector('.eva-messages'), der = e.messages.length ? e.messages[e.messages.length - 1].i : 0; if (m && der !== vuMsg) { const mien = (O.moi() || {}).id; m.innerHTML = e.messages.map(x => `<p class="${x.u === mien ? 'moi' : ''}"><b dir="auto">${esc(x.u === mien ? t('Vous') : x.n.split(' ')[0])}</b> <span dir="auto">${esc(x.t)}</span></p>`).join(''); m.scrollTop = m.scrollHeight; vuMsg = der; const d = hote.querySelector('.eva-dernier'), x = e.messages[e.messages.length - 1]; if (d && x) { d.hidden = false; d.innerHTML = `${ico('chat')}<span dir="auto"><b>${esc(x.u === mien ? t('Vous') : x.n.split(' ')[0])}</b> ${esc(x.t)}</span>`; } }
    clearInterval(hor); if (e.statut === 'encours') { battre(); hor = setInterval(battre, 500); }
  }
  function battre() { const h = hote.querySelector('[data-chrono]'); if (!h || !etat) return; const r = Math.max(0, etat.reste - (Date.now() - recu)), s = Math.ceil(r / 1000); h.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); h.classList.toggle('vite', s < 300); }
  function page(e) {
    if (e.statut === 'attente') {
      hote.innerHTML = `<div class="eva-grille"><div class="eva-principal"><p class="duel-codeaff"><span>${T('Code de l’équipe')}</span><b dir="ltr">${esc(e.code)}</b></p>${joueurs(e)}<div class="duel-choix">${e.hote ? '<button type="button" class="btn btn--primary btn--lg" data-a="demarrer"></button>' : `<p class="duel-msg">${T('Le créateur de l’équipe va lancer la partie.')}</p>`}<button type="button" class="btn btn--ghost btn--lg" data-a="partager">${ico('send')}${T('Envoyer le lien')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="quitter">${T('Quitter')}</button></div></div>${chat()}</div>`; return;
    }
    if (e.statut === 'encours') {
      const P = POSTES[e.enigme], dem = e.enigme === 'demarrage';
      hote.innerHTML = `<div class="eva-haut"><b data-chrono role="timer"></b><span>${T('Panne')} ${e.etape + 1} / 6</span>${joueurs(e)}</div><button type="button" class="eva-dernier" data-a="chat" hidden></button><div class="eva-grille"><div class="eva-principal">${plan(e.etape)}<h2>${T(P[0])}</h2><p>${T(P[1])}</p>
        <div class="eva-indices">${e.indices.map(x => { const [a, b, c] = IND[x.k](x.v); return `<div><small>${esc(a)}</small><b dir="auto">${esc(b)}</b>${c ? `<span dir="ltr">${esc(c)}</span>` : ''}</div>`; }).join('')}</div>
        ${dem ? `<div class="eva-leviers">${SYSTEMES.map((s, i) => `<button type="button" data-lev="${i + 1}"><i></i>${T(s)}</button>`).join('')}</div>` : `<form class="eva-rep" data-rep><label for="evaRep">${T(P[2])}</label><span dir="ltr">${P[3] === 'M' ? '<em>M</em>' : ''}<input id="evaRep" inputmode="decimal" autocomplete="off">${P[3] !== 'M' ? `<em>${esc(t(P[3]))}</em>` : ''}</span><button class="btn btn--primary btn--lg">${T('Valider')}</button></form>`}
        <p class="eva-verdict" role="status"></p>${e.aide || e.joueurs.length < 2 ? '' : `<button type="button" class="btn btn--ghost" data-a="aide">${ico('bulb')}${T('Voir tous les indices')} (−2 min)</button>`}</div>${chat()}</div>`; leviers(); return;
    }
    stop(); const g = e.statut === 'gagne', mm = Math.floor(e.duree / 60) + ':' + String(e.duree % 60).padStart(2, '0');
    hote.innerHTML = `<div class="duel-fin ${g ? 'gagne' : ''}">${plan(e.etape)}<h2>${T(g ? 'L’usine redémarre !' : 'Temps écoulé')}</h2>${joueurs(e)}<p>${g ? `${T('Temps')} : <b dir="ltr">${mm}</b> · ` : ''}${e.erreurs} ${T(e.erreurs > 1 ? 'erreurs' : 'erreur')}</p>${g && e.joueurs.length > 1 ? '<p class="duel-xp" dir="ltr">+80 XP</p>' : ''}<div class="jeu-boutons"><button type="button" class="btn btn--primary btn--lg" data-a="creer">${ico('rotate')}${T('Nouvelle partie')}</button><button type="button" class="btn btn--ghost btn--lg" data-a="accueil">${T('Retour')}</button></div></div>
      <h2>${T('Les réponses')}</h2><dl class="sons-carnet">${e.reponses.map(r => `<div><dt>${T(POSTES[r.id][0])}</dt><dd dir="auto">${r.id === 'demarrage' ? String(r.rep).split('').map(x => esc(sys(+x))).join(' → ') : L(r.id === 'vis' ? 'M' + r.rep : nf(r.rep) + ' ' + esc(t(POSTES[r.id][3])))}</dd></div>`).join('')}</dl>`; id = null; if (g) Y.checkBadges();
  }
  const leviers = () => hote.querySelectorAll('[data-lev]').forEach(b => { const n = suite.indexOf(+b.dataset.lev); b.classList.toggle('on', n >= 0); b.setAttribute('aria-pressed', n >= 0); b.querySelector('i').textContent = n >= 0 ? n + 1 : ''; });
  async function valider(v) { const n = etat.etape, e = await agir('evasion_repondre', { p_etape: n, p_valeur: v }); if (!e || mort) return; const z = hote.querySelector('.eva-verdict'); if (e.juste === false) { suite = []; leviers(); if (z) { z.className = 'eva-verdict non'; z.textContent = t('Ce n’est pas ça') + ' · −1 min'; } } else if (e.juste && z) { z.className = 'eva-verdict oui'; z.textContent = t('Panne réparée !'); } }
  hote.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.lev) { const v = +b.dataset.lev; suite = suite.includes(v) ? suite.filter(x => x !== v) : [...suite, v]; leviers(); if (suite.length === 5) valider(+suite.join('')); return; }
    switch (b.dataset.a) {
      case 'chat': { const c = hote.querySelector('[data-chat] input'); c.scrollIntoView({ block: 'center' }); return c.focus({ preventScroll: true }); }
      case 'creer': return lancer(() => O.rpc('evasion_creer')); case 'demarrer': return agir('evasion_demarrer', {}); case 'aide': return agir('evasion_aide', { p_etape: etat.etape });
      case 'partager': return O.partager(t('Rejoins mon équipe : l’usine s’est arrêtée !') + ' ' + t('Code') + ' : ' + etat.code, O.lien('evasion-' + etat.code)); case 'quitter': await quitter(); return accueil(); case 'accueil': return accueil();
    }
  });
  hote.addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    if (f.matches('.duel-code')) { const c = f.querySelector('input').value.trim(); if (c.length === 6) lancer(() => O.rpc('evasion_rejoindre', { p_code: c })); }
    else if (f.hasAttribute('data-rep')) { const v = parseFloat(f.querySelector('input').value.replace(/[\s\u202f]/g, '').replace(',', '.')); if (isFinite(v)) valider(v); }
    else if (f.hasAttribute('data-chat')) { const i = f.querySelector('input'), v = i.value.trim(); if (v) { i.value = ''; if (!await agir('evasion_dire', { p_texte: v })) i.value = v; } }
  });
  if (/^[a-z2-9]{6}$/i.test(param || '')) lancer(() => O.rpc('evasion_rejoindre', { p_code: param })); else accueil();
  return { detruire() { const i = id; mort = true; stop(); if (i) O.rpc('evasion_quitter', { p_id: i }).catch(() => {}); } };
}
